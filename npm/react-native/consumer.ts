// The React Native library's external consumer check: what must pass before the package joins a
// release (docs/library.md, L3).
//
//   node npm/react-native/consumer.ts [--skip-build] [--skip-android] [--xds <binary>] [--full]
//                                     [--app expo|oldest|newest|bare]... [--theme default|brand]... [--screen name]...
//                                     [--expo-mode library|ejected]
//                                     [--android-build reference|expo|expo-ejected|oldest|newest]
//                                     [--android-artifacts <directory>]
//
// It packs @xds/react-native as build.ts built it and installs it with npm into four new apps
// outside this repository. The bare apps also host an independent source reference:
//
// - an Expo app on the template's Expo SDK and React Native, with the Expo modules the glass
//   surfaces use: the scaffolded project's app/ and src/, with their imports of the project's
//   packages turned into imports of the library;
// - the same Expo app with every component ejected into the app;
// - a React Native app without Expo on the newest React Native the package supports, and one on
//   the oldest, made from the React Native template, with only the required peers. They show
//   the same design screen, through a small stand-in for the two Expo Router calls it makes,
//   and without the glass section's benchmark, which needs Reanimated.
//
// Each app is type-checked with its own TypeScript and bundled by Metro for iOS and Android.
// Then each is built for Android and run on an emulator that this run makes and deletes, and its
// screens are compared pixel by pixel: the Expo app's with the scaffolded project's app, which
// `xds create` makes from this repository under the name `xds`, and each bare app's package
// with the scaffolded sources on that same React Native version. Once with the default theme,
// and once with a custom theme
// (npm/web/consumer/brand.json): the library's apps apply it with the value
// `xds export-theme --format react-native` writes, and the scaffolded app with its token build.
//
// `--xds <binary>` names the CLI to scaffold and export with; by default it is built from this
// repository. Android needs the Android SDK at $ANDROID_HOME with a system image installed.
//
// `--app` and `--theme` narrow a run to some apps (`expo`, `oldest`, `newest`, or `bare` for
// both without Expo) and themes. Each may be given more than once; by default all are checked.
// `--expo-mode` checks only the library or ejected Expo app; by default both are checked. The
// release builds them and the shared scaffold APKs independently, then compares the artifacts
// in separate jobs so native compilation does not occupy emulator slots. A custom theme run also draws the default theme until a screen differs. `--screen`
// narrows a local diagnosis; `--full` draws every screen instead of the representative smoke set.

import { execFileSync } from "node:child_process";
import { copyFile, cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { lanes, runBeside } from "../../maven/beside.ts";
import { runGradle } from "../../maven/downloads.ts";
import { emitTypeScript } from "../../tools/design-build/src/emit.ts";
import { loadIcons } from "../../tools/design-build/src/icons.ts";
import { loadLanguages } from "../../tools/design-build/src/languages.ts";
import { loadLocales } from "../../tools/design-build/src/locales.ts";
import { readContract, themeModel } from "../../tools/design-build/src/theme-contract.ts";
import {
  ANDROID_ROLES,
  THEMES,
  type AndroidRole,
  type ConsumerRole,
  type Theme,
  androidInput,
  writeAndroidBundle,
} from "./android-artifacts.ts";
import { compareAndroid } from "./android-compare.ts";
import { timed, timedAsync } from "./android-timings.ts";
import { buildPackage, NAME, nativeModuleVersions, PEERS, root } from "./build.ts";
import { sourceImports, sourceLibrary } from "./source.ts";
type Kind = "expo" | "oldest" | "newest";
const KINDS: Kind[] = ["expo", "oldest", "newest"];

/** The two ends of the support window, as the peer range in build.ts states it. */
const NEWEST = "0.89.1";
const OLDEST = "0.86.3";
if (!PEERS["react-native"].startsWith(`>=${OLDEST.replace(/\.\d+$/, ".0")}`)) {
  throw new Error(`build.ts no longer starts the React Native range at ${OLDEST}`);
}
/**
 * The React Native CLI that makes the apps without Expo: the one the template of NEWEST asks
 * for, which makes OLDEST's app too. It moves with NEWEST. `latest` let a release of the CLI
 * reach the check the moment it was published, before npm had all of its packages.
 */
const CLI = "21.1.2";
/**
 * The native modules of the apps without Expo. OLDEST has the oldest versions the peer ranges
 * allow that build there, and the Gesture Handler of the workspace; React Native 0.89 changed the
 * code its modules are generated with, so NEWEST has the first ones made for it.
 */
const NATIVE_MODULES: Record<string, Record<string, string>> = {
  [OLDEST]: {
    "react-native-gesture-handler": "3.3.0",
    "react-native-safe-area-context": PEERS["react-native-safe-area-context"].slice(1),
    "react-native-svg": PEERS["react-native-svg"].slice(1),
  },
  [NEWEST]: {
    "react-native-gesture-handler": "3.5.2",
    "react-native-safe-area-context": PEERS["react-native-safe-area-context"].slice(1),
    "react-native-svg": "15.16.1",
  },
};

const { values: options } = parseArgs({
  options: {
    "skip-build": { type: "boolean", default: false },
    "skip-android": { type: "boolean", default: false },
    xds: { type: "string" },
    app: { type: "string", multiple: true },
    "expo-mode": { type: "string" },
    "android-build": { type: "string" },
    "android-artifacts": { type: "string" },
    theme: { type: "string", multiple: true },
    screen: { type: "string", multiple: true },
    quick: { type: "boolean", default: false },
    full: { type: "boolean", default: false },
  },
});
const buildRole = options["android-build"] as AndroidRole | undefined;
if (buildRole && !ANDROID_ROLES.includes(buildRole))
  throw new Error("unknown --android-build role");
if (
  buildRole &&
  (!options["android-artifacts"] || options["skip-android"] || options.app || options["expo-mode"])
) {
  throw new Error(
    "--android-build needs --android-artifacts and cannot be combined with --app, --expo-mode or --skip-android",
  );
}

/** The values an option names, or all of them when it is not given. */
function chosen<T extends string>(option: string, given: string[] | undefined, all: T[]): T[] {
  if (!given) return all;
  const unknown = given.filter((value) => !(all as string[]).includes(value));
  if (unknown.length > 0) {
    throw new Error(`--${option} takes ${all.join(" or ")}, not ${unknown.join(", ")}`);
  }
  return all.filter((value) => given.includes(value));
}
const kinds = chosen(
  "app",
  buildRole
    ? buildRole === "reference"
      ? []
      : [buildRole === "expo-ejected" ? "expo" : buildRole]
    : options.app?.flatMap((app) => (app === "bare" ? ["oldest", "newest"] : [app])),
  KINDS,
);
const themes = chosen("theme", options.theme, THEMES);
const expoModes = chosen(
  "expo-mode",
  buildRole
    ? [buildRole === "expo-ejected" ? "ejected" : "library"]
    : options["expo-mode"]
      ? [options["expo-mode"]]
      : undefined,
  ["library", "ejected"],
);

/** The apps this run makes, as its messages name them. */
function apps(): string {
  const names = [
    ...(kinds.includes("expo") && expoModes.includes("library") ? ["an Expo app"] : []),
    ...(kinds.includes("expo") && expoModes.includes("ejected")
      ? ["an Expo app with ejected components"]
      : []),
    ...(kinds.includes("oldest") ? [`a React Native ${OLDEST} app`] : []),
    ...(kinds.includes("newest") ? [`a React Native ${NEWEST} app`] : []),
  ];
  return names.join(" and ");
}
const work = join(tmpdir(), "xds-rn-consumer");
const out = join(tmpdir(), "xds-rn-consumer-compare");
const themeFile = join(root, "npm/web/consumer/brand.json");
const variantsFile = join(root, "npm/web/consumer/variants.json");
const ABI = process.arch === "arm64" ? "arm64-v8a" : "x86_64";

function run(command: string, args: string[], cwd: string, env: NodeJS.ProcessEnv = {}) {
  console.log(`  $ ${[command, ...args].join(" ")}`);
  execFileSync(command, args, {
    cwd,
    stdio: ["ignore", "inherit", "inherit"],
    env: { ...process.env, ...env },
  });
}

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, "utf8")) as T;
}

async function writeJson(path: string, value: unknown) {
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`);
}

async function files(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
}

/** The scaffolded project's imports of its own packages, as imports of the published one. */
function toLibrary(text: string): string {
  return text
    .replaceAll('"@xds/ui-native/', `"${NAME}/`)
    .replaceAll('"@xds/ui-native"', `"${NAME}"`)
    .replaceAll('"@xds/tokens/icons-all"', `"${NAME}/tokens/icons-all"`)
    .replaceAll('"@xds/tokens/icons"', `"${NAME}/tokens/icons"`)
    .replaceAll('"@xds/tokens"', `"${NAME}/tokens"`);
}

/** The versions the scaffolded project's pnpm catalog gives. */
async function catalog(project: string): Promise<Record<string, string>> {
  const text = await readFile(join(project, "pnpm-workspace.yaml"), "utf8");
  const block = text.split(/^catalog:\n/m)[1]?.split(/^\S/m)[0] ?? "";
  const versions: Record<string, string> = {};
  for (const line of block.split("\n")) {
    const match = line.match(/^\s+"?([^":#]+)"?:\s*(\S+)/);
    if (match?.[1] && match[2]) versions[match[1]] = match[2];
  }
  return versions;
}

// ----------------------------------------------------------------------------- the apps

type App = {
  /** Where its package.json is. */
  dir: string;
  /** What starts it on Android, as `am start -n` takes it. */
  activity: string;
  /** The address of a screen of the design preview, with the theme the check gives it. */
  uri: string;
};

/** The custom theme as the library's apps take it: the value `xds export-theme` writes. */
function exportTheme(xds: string, file: string) {
  // Outside any project, so it is typed by the published package.
  run(
    xds,
    ["export-theme", themeFile, "--name", "brand", "--format", "react-native", "--out", file],
    work,
  );
}

/** Custom visual variants exported against the published React Native package. */
function exportVariants(xds: string, file: string) {
  run(xds, ["export-variants", variantsFile, "--format", "react-native", "--out", file], work);
}

/**
 * The scaffolded Expo app, with the library in place of the project's packages. With `ejected`,
 * it ejects every component with `xds eject --all` and imports all of them from the copies.
 */
async function expoConsumer(
  xds: string,
  project: string,
  tarball: string,
  ejected = false,
): Promise<App> {
  const dir = join(work, ejected ? "expo-ejected" : "expo");
  const mobile = join(project, "apps/mobile");
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  for (const part of ["app", "src"]) {
    await cp(join(mobile, part), join(dir, part), { recursive: true });
  }
  for (const file of await files(dir)) {
    await writeFile(file, toLibrary(await readFile(file, "utf8")));
  }
  // The theme the check gives: the default one, or the custom one by its address.
  await writeFile(
    join(dir, "app/_layout.tsx"),
    `import { XdsTheme } from "${NAME}";
import { Stack, useGlobalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { brandTheme } from "../src/brand";
import { CustomVariantsSmoke } from "../src/CustomVariantsSmoke";

export default function RootLayout() {
  const { theme } = useGlobalSearchParams<{ theme?: string }>();
  void CustomVariantsSmoke;
  return (
    <XdsTheme {...(theme === "brand" ? { theme: brandTheme } : {})}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }} />
    </XdsTheme>
  );
}
`,
  );
  exportTheme(xds, join(dir, "src/brand.ts"));
  exportVariants(xds, join(dir, "src/variants.ts"));
  await writeFile(
    join(dir, "src/CustomVariantsSmoke.tsx"),
    `import { Badge, Banner, Button, Card, Chip, Defaults, IconButton, Labels, Text } from "${NAME}";
import { trash } from "${NAME}/icons";
import {
  announcementBanner,
  badgeTones,
  bannerTones,
  betaBadge,
  buttonVariants,
  cardVariants,
  chipVariants,
  eyebrowText,
  featuredCard,
  filterAccentChip,
  ghostDangerButton,
  promotionButton,
  textVariants,
} from "./variants";

export function CustomVariantsSmoke() {
  return (
    <Labels locale="ar-SA" applyDirection>
      <Defaults
        value={{
          Button: { variant: promotionButton },
          Badge: { tone: betaBadge },
          Banner: { tone: announcementBanner },
          Card: { variant: featuredCard },
          Chip: { variant: filterAccentChip },
          Text: { variant: eyebrowText },
        }}
      >
        <Button variant={promotionButton} label="Upgrade" onPress={() => {}} />
        <IconButton variant={ghostDangerButton} icon={trash} label="Delete" onPress={() => {}} />
        {buttonVariants.map((variant) => (
          <Button key={variant.name} variant={variant} label={variant.name} onPress={() => {}} />
        ))}
        {badgeTones.map((tone) => (
          <Badge key={tone.name} tone={tone} label={tone.name} />
        ))}
        {bannerTones.map((tone) => (
          <Banner key={tone.name} tone={tone}>
            {tone.name}
          </Banner>
        ))}
        {cardVariants.map((variant) => (
          <Card key={variant.name} variant={variant} title={variant.name}>
            <Text>{variant.name}</Text>
          </Card>
        ))}
        {chipVariants.map((variant) => (
          <Chip
            key={variant.name}
            variant={variant}
            label={variant.name}
            selected
            onPress={() => {}}
          />
        ))}
        {textVariants.map((variant) => (
          <Text key={variant.name} variant={variant}>
            {variant.name}
          </Text>
        ))}
      </Defaults>
    </Labels>
  );
}
`,
  );
  const scheme = ejected ? "xdsconsumerejected" : "xdsconsumer";
  const bundleId = ejected ? "dev.xds.consumerejected" : "dev.xds.consumer";
  const app = await readJson<{ expo: Record<string, unknown> }>(join(mobile, "app.json"));
  app.expo = {
    ...app.expo,
    name: ejected ? "xds consumer ejected" : "xds consumer",
    slug: ejected ? "xds-consumer-ejected" : "xds-consumer",
    scheme,
    ios: { ...(app.expo.ios as object), bundleIdentifier: bundleId },
    android: { package: bundleId },
  };
  await writeJson(join(dir, "app.json"), app);
  await copyFile(join(mobile, "tsconfig.json"), join(dir, "tsconfig.json"));
  await writeFile(join(dir, "expo-env.d.ts"), '/// <reference types="expo/types" />\n');
  const versions = await catalog(project);
  const source = await readJson<{
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
  }>(join(mobile, "package.json"));
  const pinned = (list: Record<string, string>) =>
    Object.fromEntries(
      Object.entries(list)
        .filter(([name]) => !name.startsWith("@xds/"))
        .map(([name, version]) => [
          name,
          version === "catalog:" ? (versions[name] ?? "") : version,
        ]),
    );
  await writeJson(join(dir, "package.json"), {
    name: ejected ? "xds-consumer-expo-ejected" : "xds-consumer-expo",
    version: "1.0.0",
    private: true,
    main: "expo-router/entry",
    dependencies: { ...pinned(source.dependencies), [NAME]: `file:${tarball}` },
    devDependencies: pinned(source.devDependencies),
  });
  await runBeside(
    "npm",
    ["install", "--prefer-offline", "--no-audit", "--no-fund", "--loglevel=error"],
    dir,
  );

  if (ejected) {
    await runBeside(xds, ["eject", "--all", "--project", dir], dir);
    const listed = JSON.parse(
      execFileSync(xds, ["eject", "--list", "--json", "--project", dir], {
        cwd: dir,
        encoding: "utf8",
      }),
    ) as {
      prefix: string | null;
      components: { name: string }[];
      files: { path: string; state: string }[];
    };
    const ejectManifest = await readJson<{
      groups: { components: string[]; files: { path: string }[] }[];
    }>(join(dir, "node_modules/@xds/react-native/eject/manifest.json"));
    const expectedCount = ejectManifest.groups.reduce(
      (sum, group) => sum + group.components.length,
      0,
    );
    if (listed.prefix !== null) {
      throw new Error(`expected null prefix for React Native eject, got ${listed.prefix}`);
    }
    if (listed.components.length !== expectedCount) {
      throw new Error(
        `expected ${expectedCount} ejected components, got ${listed.components.length}`,
      );
    }
    const dirty = listed.files.filter((file) => file.state !== "unchanged");
    if (dirty.length > 0) {
      throw new Error(`unexpected dirty ejected files: ${dirty.map((f) => f.path).join(", ")}`);
    }
    // Re-export every ejected component beside the library's runtime providers and hooks.
    const componentExports = ejectManifest.groups
      .flatMap((group) => group.files.map((file) => file.path))
      .filter((path) => path.endsWith(".tsx"))
      .sort()
      .map((path) => `export * from "./components/xds/${path.replace(/\.tsx$/, "")}";`);
    await writeFile(
      join(dir, "src/ejected.ts"),
      [
        ...componentExports,
        `export {`,
        `  type Colors,`,
        `  type ComponentDefaults,`,
        `  type ComponentLabels,`,
        `  type Contrast,`,
        `  type ControlSize,`,
        `  Defaults,`,
        `  directionForLocale,`,
        `  type Fonts,`,
        `  type LabelLocale,`,
        `  Labels,`,
        `  type LocaleDirection,`,
        `  type QueuedToast,`,
        `  queueToast,`,
        `  type Surface,`,
        `  type Theme,`,
        `  themed,`,
        `  useColors,`,
        `  useContrast,`,
        `  useScheme,`,
        `  useTheme,`,
        `  XdsTheme,`,
        `} from "${NAME}";`,
        "",
      ].join("\n"),
    );
    const barrel = join(dir, "src/ejected");
    for (const file of await files(dir)) {
      if (!file.startsWith(join(dir, "app")) && !file.startsWith(join(dir, "src"))) {
        continue;
      }
      if (file === `${barrel}.ts` || file.startsWith(join(dir, "src/components/xds"))) continue;
      if (!/\.tsx?$/.test(file)) continue;
      const text = await readFile(file, "utf8");
      if (!text.includes(`"${NAME}"`)) continue;
      const rel = relative(dirname(file), barrel).replaceAll("\\", "/");
      await writeFile(
        file,
        text.replaceAll(`"${NAME}"`, JSON.stringify(rel.startsWith(".") ? rel : `./${rel}`)),
      );
    }
  }

  return {
    dir,
    activity: `${bundleId}/.MainActivity`,
    uri: `${scheme}://design?{query}&theme={theme}`,
  };
}

/** One at a time: npx installs the command line tool into one directory for every run of it. */
const initializing = lanes(1);

/**
 * A React Native app without Expo, from the template of a React Native version, with the
 * library and its required peers only. It shows the scaffolded project's design screen.
 */
async function bareConsumer(
  name: string,
  version: string,
  project: string,
  tarball: string,
  source: string,
): Promise<App> {
  const dir = join(work, name.toLowerCase());
  await rm(dir, { recursive: true, force: true });
  await initializing(() =>
    runBeside(
      "npx",
      [
        "--yes",
        `@react-native-community/cli@${CLI}`,
        "init",
        name,
        "--version",
        version,
        "--directory",
        dir,
        "--skip-install",
        "--skip-git-init",
        "--pm",
        "npm",
      ],
      work,
    ),
  );
  const manifest = await readJson<{ dependencies: Record<string, string> }>(
    join(dir, "package.json"),
  );
  manifest.dependencies = {
    ...manifest.dependencies,
    [NAME]: `file:${tarball}`,
    ...NATIVE_MODULES[version],
  };
  await writeJson(join(dir, "package.json"), manifest);
  const localSource = join(dir, "source-ui");
  await cp(source, localSource, { recursive: true });

  // The design screen at the app's root and its sections in design/, as the Expo app's
  // app/design.tsx and src/design/ are laid out relative to each other.
  const mobile = join(project, "apps/mobile");
  const sections = (await readdir(join(mobile, "src/design"))).filter((name) =>
    /\.tsx?$/.test(name),
  );
  const screen = [
    { from: join(mobile, "app/design.tsx"), to: join(dir, "Design.tsx") },
    ...sections.map((name) => ({
      from: join(mobile, "src/design", name),
      to: join(dir, "design", name),
    })),
  ];
  // What the screen's files may import of their own: each other, and the two stand-ins below.
  const known = new Set([
    ...screen.map(({ to }) => to.replace(/\.tsx?$/, "")),
    join(dir, "router"),
    join(dir, "GlassPreview"),
  ]);
  await mkdir(join(dir, "design"), { recursive: true });
  for (const { from, to } of screen) {
    const text = toLibrary(await readFile(from, "utf8"))
      .replace('from "expo-router";', 'from "./router";')
      .replaceAll('from "../src/', 'from "./');
    for (const [, path = ""] of text.matchAll(/from "(\.\.?\/[^"]+)"/g)) {
      if (!known.has(join(dirname(to), path).replace(/\.tsx?$/, ""))) {
        throw new Error(`${from} imports ${path}, which this check does not stand in for`);
      }
    }
    await writeFile(to, text);
  }
  await mkdir(join(dir, "source-design"), { recursive: true });
  for (const { from, to } of screen) {
    const target =
      to === join(dir, "Design.tsx")
        ? join(dir, "SourceDesign.tsx")
        : join(dir, "source-design", to.slice(join(dir, "design").length + 1));
    const text = sourceImports(await readFile(from, "utf8"), target, localSource)
      .replace('from "expo-router";', 'from "./router";')
      .replaceAll('from "../src/design/', 'from "./source-design/')
      .replaceAll('from "../src/', 'from "./');
    await writeFile(target, text);
  }
  // The two calls the screen makes to Expo Router: the address's query, and a screen option.
  await writeFile(
    join(dir, "router.tsx"),
    `import { createContext, useContext } from "react";

export const Params = createContext<Record<string, string>>({});

export function useLocalSearchParams<T>(): T {
  return useContext(Params) as T;
}

export const Stack = { Screen: (_props: { options?: object }) => null };
`,
  );
  // The glass section's benchmark scrolls with Reanimated, which this app does not have.
  await writeFile(
    join(dir, "GlassPreview.tsx"),
    "export function GlassPreview(_props: Record<string, unknown>) {\n  return null;\n}\n",
  );
  exportTheme(join(work, "xds"), join(dir, "brand.ts"));
  await writeFile(
    join(dir, "App.tsx"),
    `import { XdsTheme } from "${NAME}";
import { XdsTheme as SourceTheme } from "./source-ui/index.js";
import { useEffect, useState } from "react";
import { Linking, StatusBar, useColorScheme } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { brandTheme } from "./brand";
import Design from "./Design";
import SourceDesign from "./SourceDesign";
import { Params } from "./router";

/** The design screen at the address the app was opened with: its query, and the theme. */
export default function App() {
  const [params, setParams] = useState<Record<string, string>>();
  const scheme = useColorScheme();
  useEffect(() => {
    void Linking.getInitialURL().then((url) => {
      const query = url?.split("?")[1] ?? "";
      setParams(Object.fromEntries(new URLSearchParams(query)));
    });
  }, []);
  if (!params) return null;
  const Theme = params.source === "1" ? SourceTheme : XdsTheme;
  const Screen = params.source === "1" ? SourceDesign : Design;
  return (
    <SafeAreaProvider>
      <StatusBar barStyle={scheme === "dark" ? "light-content" : "dark-content"} />
      <Theme {...(params.theme === "brand" ? { theme: brandTheme } : {})}>
        <Params value={params}>
          <Screen />
        </Params>
      </Theme>
    </SafeAreaProvider>
  );
}
`,
  );
  await runBeside(
    "npm",
    ["install", "--prefer-offline", "--no-audit", "--no-fund", "--loglevel=error"],
    dir,
  );
  const id = `com.${name.toLowerCase()}`;
  return {
    dir,
    activity: `${id}/.MainActivity`,
    uri: "xdsbare://design?{query}&theme={theme}",
  };
}

/** Type-checks an app with its own TypeScript and bundles it with Metro for both systems. */
function checkJavaScript(app: App, expo: boolean) {
  timed(`typescript.${basename(app.dir)}`, () => run("npx", ["tsc", "--noEmit"], app.dir));
  if (expo) {
    const args = ["expo", "export", "--platform", "android", "--platform", "ios"];
    timed(`metro.${basename(app.dir)}`, () =>
      run("npx", [...args, "--output-dir", join(app.dir, "dist")], app.dir),
    );
    return;
  }
  for (const platform of ["android", "ios"]) {
    timed(`metro.${basename(app.dir)}.${platform}`, () =>
      run(
        "npx",
        [
          "react-native",
          "bundle",
          "--platform",
          platform,
          "--dev",
          "false",
          "--entry-file",
          "index.js",
          "--bundle-output",
          join(app.dir, `dist/index.${platform}.js`),
          "--assets-dest",
          join(app.dir, "dist", platform),
        ],
        app.dir,
      ),
    );
  }
}

/**
 * Builds an app's release APK for this machine's processor. Every build comes before the
 * emulator starts, and leaves no Gradle daemon behind to hold the memory the emulator needs, nor
 * the Kotlin daemon, which stops with the last Gradle daemon that uses it (maven/consumer.ts).
 */
function assemble(android: string, rebundle = false, phase = relative(work, android)): string {
  const gradlew = join(android, "gradlew");
  const args = [
    ...(rebundle ? [":app:createBundleReleaseJsAndAssets", "--rerun"] : []),
    ":app:assembleRelease",
    `-PreactNativeArchitectures=${ABI}`,
    "--no-daemon",
    "--console=plain",
    "--quiet",
  ];
  console.log(`  $ ${[gradlew, ...args].join(" ")}`);
  timed(`apk.${phase}`, () => runGradle(gradlew, args, android));
  return join(android, "app/build/outputs/apk/release/app-release.apk");
}

// ----------------------------------------------------------------------------- the screens

/**
 * Each screen the pictures show: every section of the design preview at the top of the screen,
 * and each overlay open, as `?section=` and the overlay's parameter open them.
 */
async function screens(project: string): Promise<{ name: string; query: string }[]> {
  const design = await readFile(join(project, "apps/mobile/app/design.tsx"), "utf8");
  // Each section is its own component, given its key where the screen lists them.
  const keys = [...design.matchAll(/<[A-Z]\w*Section\s+key="([a-z-]+)"/g)].map(
    (match) => match[1] ?? "",
  );
  if (keys.length < 10)
    throw new Error("design.tsx lists its sections in a way this check does not read");
  return [
    ...keys.map((key) => ({ name: key, query: `section=${key}` })),
    { name: "sheet", query: "section=navigation&sheet=1" },
    { name: "select", query: "section=controls&select=1" },
    { name: "datepicker", query: "section=controls&datepicker=1" },
    { name: "daterange", query: "section=controls&daterange=1" },
    { name: "menu-open", query: "section=menu&menu=1" },
    { name: "dialog-open", query: "section=dialog&dialog=1" },
    { name: "toast-open", query: "section=toast&toast=1" },
    { name: "glass-solid", query: "section=glass&glass=solid" },
  ];
}

// ----------------------------------------------------------------------------- the run

const packageDir = options["skip-build"]
  ? join(root, "npm/dist/react-native/package")
  : await buildPackage(join(root, "npm/dist/react-native"));
await rm(work, { recursive: true, force: true });
await rm(out, { recursive: true, force: true });
await mkdir(work, { recursive: true });
const packed = JSON.parse(
  execFileSync("npm", ["pack", packageDir, "--pack-destination", work, "--json"], {
    encoding: "utf8",
  }),
) as { filename: string }[];
const tarball = join(work, packed[0]?.filename ?? "");

// What an app's build says the native module is: the release, as package.json says.
const { version } = await readJson<{ version: string }>(join(packageDir, "package.json"));
for (const [path, said] of Object.entries(await nativeModuleVersions(packageDir))) {
  if (said !== version) {
    throw new Error(`${path} gives the native module version ${said}, not ${version}`);
  }
}
console.log(`The native module's Gradle build and podspec say ${version}, as package.json does.`);

let xds = options.xds;
if (!xds) {
  run("cargo", ["build", "--quiet", "--package", "xds"], root);
  xds = join(root, "target/debug/xds");
}
await copyFile(xds, join(work, "xds"));
xds = join(work, "xds");

// The scaffolded project, named as the library is, and the custom theme as its token build
// writes it.
const project = join(work, "scaffold");
run(xds, ["create", project, "--name", "xds", "--targets", "mobile-react-native", "--yes"], work);
run("pnpm", ["install", "--silent"], project);
const tokensFile = join(project, "packages/tokens/src/generated/tokens.ts");
const defaultTokens = await readFile(tokensFile, "utf8");
const brandModel = await themeModel(
  project,
  JSON.parse(await readFile(themeFile, "utf8")),
  await readContract(project),
);
brandModel.icons = await loadIcons(join(project, "design/icons"));
brandModel.locales = await loadLocales(project);
brandModel.languages = await loadLanguages(project);
const brandTokens = emitTypeScript(brandModel);

type ExpoApp = { label: string; app: App; id: ConsumerRole };
type BareApp = { version: string; app: App; id: ConsumerRole };

// The apps are made side by side: most of that is npm installing them.
const expoApps: ExpoApp[] = await Promise.all(
  (kinds.includes("expo") ? expoModes : []).map(async (mode) => ({
    label: mode === "ejected" ? "expo ejected" : "expo",
    app: await expoConsumer(xds, project, tarball, mode === "ejected"),
    id: mode === "ejected" ? "expo-ejected" : "expo",
  })),
);
const bareKinds = (
  [
    ["oldest", "XdsOldest", OLDEST],
    ["newest", "XdsNewest", NEWEST],
  ] as const
).filter(([kind]) => kinds.includes(kind));
const source = join(work, "source-ui");
if (bareKinds.length > 0) await sourceLibrary(project, source);
const bare: BareApp[] = await Promise.all(
  bareKinds.map(async ([kind, name, version]) => ({
    version,
    app: await bareConsumer(name, version, project, tarball, source),
    id: kind,
  })),
);
// One after the other: Metro takes every core for itself.
for (const { app } of expoApps) checkJavaScript(app, true);
for (const { app } of bare) checkJavaScript(app, false);
if (expoApps.length + bare.length > 0) {
  console.log(`${apps()} type-check against the package and bundle for iOS and Android.`);
}

if (options["skip-android"]) {
  console.log(`${NAME} installs, type-checks and bundles in ${apps()}.`);
} else {
  const artifacts = resolve(options["android-artifacts"] ?? join(work, "android"));
  const input = await androidInput(root, xds, packageDir);
  const available = await screens(project);
  const mobile = join(project, "apps/mobile");
  if (buildRole === "reference" || (!buildRole && expoApps.length > 0)) {
    const apks = new Map<Theme, string>();
    run("pnpm", ["exec", "expo", "prebuild", "--platform", "android", "--no-install"], mobile);
    for (const theme of themes) {
      await writeFile(tokensFile, theme === "brand" ? brandTokens : defaultTokens);
      const apk = join(work, `scaffold-${theme}.apk`);
      await copyFile(assemble(join(mobile, "android"), true, `reference.${theme}`), apk);
      apks.set(theme, apk);
    }
    await writeFile(tokensFile, defaultTokens);
    await writeAndroidBundle(
      artifacts,
      {
        id: "reference",
        label: "scaffold",
        input,
        themes,
        screens: available,
        app: { activity: "com.example.xds.mobile/.MainActivity", uri: "xds://design?{query}" },
      },
      apks,
    );
  }
  const consumerIds: ConsumerRole[] = [];
  for (const { id, app, label } of expoApps) {
    run("npx", ["expo", "prebuild", "--platform", "android", "--no-install"], app.dir);
    const apk = assemble(join(app.dir, "android"), false, id);
    await writeAndroidBundle(
      artifacts,
      {
        id,
        label,
        input,
        themes,
        screens: available,
        app: { activity: app.activity, uri: app.uri },
      },
      new Map(themes.map((theme) => [theme, apk])),
    );
    consumerIds.push(id);
  }
  for (const { id, version, app } of bare) {
    const apk = assemble(join(app.dir, "android"), false, id);
    await writeAndroidBundle(
      artifacts,
      {
        id,
        label: `react native ${version}`,
        input,
        themes,
        screens: available,
        app: { activity: app.activity, uri: app.uri },
        referenceUri: "xdsbare://design?{query}&source=1&theme={theme}",
      },
      new Map(themes.map((theme) => [theme, apk])),
    );
    consumerIds.push(id);
  }
  if (buildRole) {
    console.log(`Android artifact ${buildRole}: ${artifacts}`);
  } else {
    const differences = await timedAsync("android.compare", () =>
      compareAndroid({
        artifacts,
        apps: consumerIds,
        themes,
        screen: options.screen,
        full: options.full,
        work,
        out,
      }),
    );
    process.exitCode = differences === 0 ? 0 : 1;
  }
}
