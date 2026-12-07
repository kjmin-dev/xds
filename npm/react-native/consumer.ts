// The React Native library's external consumer check: what must pass before the package joins a
// release (docs/library.md, L3).
//
//   node npm/react-native/consumer.ts [--skip-build] [--skip-android] [--xds <binary>] [--full]
//                                     [--app expo|oldest|newest|bare]... [--theme default|brand]... [--screen name]...
//                                     [--expo-mode library|ejected]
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
// release separates them so each job can finish its native builds and screen comparisons within
// its timeout. A custom theme run also draws the default theme until a screen differs. `--screen`
// narrows a local diagnosis; `--full` draws every screen instead of the representative smoke set.

import { execFileSync } from "node:child_process";
import { copyFile, cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import { runGradle } from "../../maven/downloads.ts";
import { type Emulator, startEmulator, takeSame } from "../../maven/emulator.ts";
import { decodePng, describeDifference, difference, isBlank } from "../../maven/png.ts";
import { emitTypeScript } from "../../tools/design-build/src/emit.ts";
import { loadIcons } from "../../tools/design-build/src/icons.ts";
import { loadLocales } from "../../tools/design-build/src/locales.ts";
import { readContract, themeModel } from "../../tools/design-build/src/theme-contract.ts";
import { buildPackage, NAME, nativeModuleVersions, PEERS, root } from "./build.ts";
import { sourceImports, sourceLibrary } from "./source.ts";

type Theme = "default" | "brand";
const THEMES: Theme[] = ["default", "brand"];
type Kind = "expo" | "oldest" | "newest";
const KINDS: Kind[] = ["expo", "oldest", "newest"];

/** The two ends of the support window, as the peer range in build.ts states it. */
const NEWEST = "0.88.1";
const OLDEST = "0.86.3";
if (!PEERS["react-native"].startsWith(`>=${OLDEST.replace(/\.\d+$/, ".0")}`)) {
  throw new Error(`build.ts no longer starts the React Native range at ${OLDEST}`);
}
/**
 * The React Native CLI that makes the apps without Expo: the one the template of NEWEST asks
 * for, which makes OLDEST's app too. It moves with NEWEST. `latest` let a release of the CLI
 * reach the check the moment it was published, before npm had all of its packages.
 */
const CLI = "20.2.0";

const { values: options } = parseArgs({
  options: {
    "skip-build": { type: "boolean", default: false },
    "skip-android": { type: "boolean", default: false },
    xds: { type: "string" },
    app: { type: "string", multiple: true },
    "expo-mode": { type: "string" },
    theme: { type: "string", multiple: true },
    screen: { type: "string", multiple: true },
    quick: { type: "boolean", default: false },
    full: { type: "boolean", default: false },
  },
});
const SMOKE_SCREENS = ["colors", "buttons", "controls", "sheet"];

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
  options.app?.flatMap((app) => (app === "bare" ? ["oldest", "newest"] : [app])),
  KINDS,
);
const themes = chosen("theme", options.theme, THEMES);
const expoModes = chosen("expo-mode", options["expo-mode"] ? [options["expo-mode"]] : undefined, [
  "library",
  "ejected",
]);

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
  link: (query: string, theme: Theme) => string;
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
 * it ejects every component with `xds eject --all` and imports all 58 components from the copies.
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
    `import { Badge, Banner, Button, Defaults, IconButton, Labels, Text } from "${NAME}";
import { trash } from "${NAME}/icons";
import {
  announcementBanner,
  badgeTones,
  bannerTones,
  betaBadge,
  buttonVariants,
  eyebrowText,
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
  run("npm", ["install", "--prefer-offline", "--no-audit", "--no-fund", "--loglevel=error"], dir);

  if (ejected) {
    run(xds, ["eject", "--all", "--project", dir], dir);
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
      .filter((path) => path.endsWith(".tsx") && path !== "Calendar.tsx")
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
    link: (query, theme) => `${scheme}://design?${query}&theme=${theme}`,
  };
}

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
  run(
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
  );
  const manifest = await readJson<{ dependencies: Record<string, string> }>(
    join(dir, "package.json"),
  );
  manifest.dependencies = {
    ...manifest.dependencies,
    [NAME]: `file:${tarball}`,
    "react-native-gesture-handler": PEERS["react-native-gesture-handler"].slice(1),
    "react-native-safe-area-context": PEERS["react-native-safe-area-context"].slice(1),
    "react-native-svg": PEERS["react-native-svg"].slice(1),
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
  run("npm", ["install", "--prefer-offline", "--no-audit", "--no-fund", "--loglevel=error"], dir);
  const id = `com.${name.toLowerCase()}`;
  return {
    dir,
    activity: `${id}/.MainActivity`,
    link: (query, theme) => `xdsbare://design?${query}&theme=${theme}`,
  };
}

/** Type-checks an app with its own TypeScript and bundles it with Metro for both systems. */
function checkJavaScript(app: App, expo: boolean) {
  run("npx", ["tsc", "--noEmit"], app.dir);
  if (expo) {
    const args = ["expo", "export", "--platform", "android", "--platform", "ios"];
    run("npx", [...args, "--output-dir", join(app.dir, "dist")], app.dir);
    return;
  }
  for (const platform of ["android", "ios"]) {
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
    );
  }
}

/**
 * Builds an app's release APK for this machine's processor. Every build comes before the
 * emulator starts, and leaves no Gradle daemon behind to hold the memory the emulator needs, nor
 * the Kotlin daemon, which stops with the last Gradle daemon that uses it (maven/consumer.ts).
 */
function assemble(android: string, rebundle = false): string {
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
  runGradle(gradlew, args, android);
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

/**
 * Opens a screen afresh at its address and waits until it shows the activity's first frames
 * and stops changing, as the Compose library's check does.
 */
async function shoot(emulator: Emulator, app: App, uri: string): Promise<Buffer> {
  const [pkg = app.activity, activity = app.activity] = app.activity.split("/");
  emulator.adb(["shell", "am", "force-stop", pkg]);
  try {
    // The device's shell reads the command line: the address is quoted for its `&`s.
    emulator.adb([
      "shell",
      "am",
      "start",
      "-W",
      "-a",
      "android.intent.action.VIEW",
      "-d",
      `'${uri}'`,
      "-n",
      app.activity,
    ]);
  } catch {
    console.log(`  ${uri}: the launch was not reported`);
  }
  const ready = (picture: Buffer) => {
    if (isBlank(decodePng(picture))) return false;
    const windows = emulator.adb(["shell", "dumpsys", "window"]).toString();
    return (
      !windows.includes(`Splash Screen ${pkg}`) &&
      (windows.match(/mCurrentFocus=.*/)?.[0].includes(activity) ?? false)
    );
  };
  await sleep(2000);
  let last = emulator.screenshot();
  for (let tries = 0; tries < 40; tries++) {
    await sleep(700);
    const next = emulator.screenshot();
    if (next.equals(last) && ready(next) && (await emulator.demoMode())) return next;
    last = next;
  }
  throw new Error(`${uri} did not settle on a drawn screen`);
}

let differences = 0;

/**
 * Each screen of one app beside the same screen of the other, in both modes, one right after
 * the other, until a picture of the one is the same as a picture of the other (`takeSame`),
 * three times each at most. Every picture of a screen that never matched is kept.
 */
async function compareApps(
  emulator: Emulator,
  label: string,
  pair: [reference: App, referenceTheme: Theme, library: App, libraryTheme: Theme],
  list: { name: string; query: string }[],
): Promise<Map<string, Buffer>> {
  const [reference, referenceTheme, library, libraryTheme] = pair;
  const drawn = new Map<string, Buffer>();
  let differ = 0;
  for (const mode of ["light", "dark"]) {
    emulator.adb(["shell", "cmd", "uimode", "night", mode === "dark" ? "yes" : "no"]);
    await sleep(1500);
    for (const screen of list) {
      const name = `${screen.name}-${mode}.png`;
      const takes = await takeSame(
        async () => [
          await shoot(emulator, reference, reference.link(screen.query, referenceTheme)),
          await shoot(emulator, library, library.link(screen.query, libraryTheme)),
        ],
        (found) =>
          console.log(`  ${label}: ${name} differs in ${describeDifference(found)}; taken again`),
      );
      drawn.set(name, takes.pair[1]);
      if (takes.same) continue;
      differ++;
      const where = join(out, label.replaceAll(/\W+/g, "-"));
      await mkdir(where, { recursive: true });
      for (const [side, pictures] of [
        ["reference", takes.reference],
        ["library", takes.library],
      ] as const) {
        for (const [index, picture] of pictures.entries()) {
          const suffix = index === pictures.length - 1 ? "" : `-take${index + 1}`;
          await writeFile(
            join(where, `${side}-${name.replace(/\.png$/, "")}${suffix}.png`),
            picture,
          );
        }
      }
      const found = difference(decodePng(takes.pair[0]), decodePng(takes.pair[1]));
      console.log(`  ${label}: ${name} differs in ${describeDifference(found)}`);
    }
  }
  differences += differ;
  console.log(`${label}: ${list.length * 2} screens compared, ${differ} differ`);
  return drawn;
}

/**
 * Fails the run when the custom theme changed none of an app's screens. Without the default
 * theme's pictures from this run, it draws the app with the default theme in the mode the
 * emulator is left in, screen after screen, until one differs from the custom theme's.
 */
async function checkThemed(
  emulator: Emulator,
  label: string,
  app: App,
  list: { name: string; query: string }[],
  branded: Map<string, Buffer>,
  plain: Map<string, Buffer> | undefined,
) {
  if (plain) {
    const same = [...plain].filter(([name, picture]) => branded.get(name)?.equals(picture));
    console.log(
      `${label}: the custom theme changes ${plain.size - same.length} of ${plain.size} screens`,
    );
    if (same.length < plain.size) return;
  } else {
    const mode = "dark";
    emulator.adb(["shell", "cmd", "uimode", "night", "yes"]);
    await sleep(1500);
    for (const screen of list) {
      const picture = await shoot(emulator, app, app.link(screen.query, "default"));
      if (!picture.equals(branded.get(`${screen.name}-${mode}.png`) ?? Buffer.alloc(0))) {
        console.log(`${label}: the custom theme changes ${screen.name}-${mode}.png`);
        return;
      }
    }
  }
  differences++;
  console.log(`  ${label}: the custom theme changed nothing`);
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
const brandTokens = emitTypeScript(brandModel);

const expoApps: {
  label: string;
  app: App;
  drawn: Map<Theme, Map<string, Buffer>>;
}[] = [];
if (kinds.includes("expo")) {
  for (const mode of expoModes) {
    expoApps.push({
      label: mode === "ejected" ? "expo ejected" : "expo",
      app: await expoConsumer(xds, project, tarball, mode === "ejected"),
      drawn: new Map(),
    });
  }
}
const bare: {
  version: string;
  app: App;
  reference: App;
  drawn: Map<Theme, Map<string, Buffer>>;
}[] = [];
if (kinds.some((kind) => kind !== "expo")) {
  const source = join(work, "source-ui");
  await sourceLibrary(project, source);
  for (const [kind, name, version] of [
    ["oldest", "XdsOldest", OLDEST],
    ["newest", "XdsNewest", NEWEST],
  ] as const) {
    if (!kinds.includes(kind)) continue;
    const app = await bareConsumer(name, version, project, tarball, source);
    bare.push({
      version,
      app,
      reference: { ...app, link: (query, theme) => app.link(`${query}&source=1`, theme) },
      drawn: new Map(),
    });
  }
}
for (const { app } of expoApps) checkJavaScript(app, true);
for (const { app } of bare) checkJavaScript(app, false);
console.log(`${apps()} type-check against the package and bundle for iOS and Android.`);

if (!options["skip-android"]) {
  // The scaffolded app, built once for each theme, which the Expo app is compared with.
  const mobile = join(project, "apps/mobile");
  const scaffolded = new Map<Theme, string>();
  const apks = new Map<App, string>();
  if (expoApps.length > 0) {
    run("pnpm", ["exec", "expo", "prebuild", "--platform", "android", "--no-install"], mobile);
    for (const theme of themes) {
      await writeFile(tokensFile, theme === "brand" ? brandTokens : defaultTokens);
      const apk = join(work, `scaffold-${theme}.apk`);
      // Metro reads the workspace's packages, which Gradle does not watch: the bundle is made again.
      await copyFile(assemble(join(mobile, "android"), true), apk);
      scaffolded.set(theme, apk);
    }
    await writeFile(tokensFile, defaultTokens);
    for (const { app } of expoApps) {
      run("npx", ["expo", "prebuild", "--platform", "android", "--no-install"], app.dir);
      apks.set(app, assemble(join(app.dir, "android")));
    }
  }
  for (const { app } of bare) apks.set(app, assemble(join(app.dir, "android")));
  const reference: App = {
    dir: mobile,
    activity: "com.example.xds.mobile/.MainActivity",
    link: (query) => `xds://design?${query}`,
  };

  const available = await screens(project);
  const selected = chosen(
    "screen",
    options.screen ?? (options.full ? undefined : SMOKE_SCREENS),
    available.map(({ name }) => name),
  );
  const list = available.filter(({ name }) => selected.includes(name));
  const log = join(work, "emulator.log");
  const emulator = await startEmulator(work, log);
  try {
    for (const apk of apks.values()) emulator.adb(["install", "-r", "-t", apk]);
    for (const theme of themes) {
      if (expoApps.length > 0) {
        emulator.adb(["install", "-r", "-t", scaffolded.get(theme) ?? ""]);
        for (const { label, app, drawn } of expoApps) {
          drawn.set(
            theme,
            await compareApps(
              emulator,
              `${label}, ${theme} theme`,
              [reference, "default", app, theme],
              list,
            ),
          );
        }
      }
      for (const { app, reference, version, drawn } of bare) {
        drawn.set(
          theme,
          await compareApps(
            emulator,
            `react native ${version}, ${theme} theme`,
            [reference, theme, app, theme],
            list,
          ),
        );
      }
    }
    // The app whose pictures compareApps keeps is the second of its pair.
    const themed: [string, App | undefined, Map<Theme, Map<string, Buffer>>][] = [
      ...expoApps.map(
        ({ label, app, drawn }) =>
          [label, app, drawn] as [string, App, Map<Theme, Map<string, Buffer>>],
      ),
      ...bare.map(
        ({ app, version, drawn }) =>
          [`react native ${version}`, app, drawn] as [string, App, Map<Theme, Map<string, Buffer>>],
      ),
    ];
    for (const [label, app, drawn] of themed) {
      const branded = drawn.get("brand");
      if (app && branded) {
        await checkThemed(emulator, label, app, list, branded, drawn.get("default"));
      }
    }
  } finally {
    emulator.stop();
  }
}

const drawnWith =
  themes.length === 2
    ? "the default theme and a custom one"
    : themes[0] === "brand"
      ? "a custom theme"
      : "the default theme";
const drawnAs = "as the scaffolded sources do on each React Native version";
console.log(
  differences === 0
    ? `${NAME} installs, type-checks and bundles in ${apps()}${options["skip-android"] ? "" : `, and draws the design preview ${drawnAs}, with ${drawnWith}`}.`
    : `${differences} screens differ. Both sides of each are in ${out}.`,
);
process.exitCode = differences === 0 ? 0 : 1;
