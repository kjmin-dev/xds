// Builds the React Native library's npm package into npm/dist/react-native, ready for
// `npm publish`:
//
//   node npm/react-native/build.ts [--out <dir>]
//
// @xds/react-native, at the release version: the components of packages/ui-native compiled to
// JavaScript by tsrs and React Compiler, with their declarations, the tokens they draw with
// inside the package (the channel
// is one package, docs/library.md), the preset themes as values, and the native module the glass
// surfaces read the system's settings with. It is renamed from the placeholder `acme` to `xds`
// the way `xds create` renames a project, and the build fails if `acme` is left anywhere, or if
// React Compiler leaves a component or a hook out.

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { copyFile, cp, mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, extname, join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { emitTypeScriptTheme } from "../../tools/design-build/src/emit.ts";
import { loadModel } from "../../tools/design-build/src/model.ts";
import { listThemes } from "../../tools/design-build/src/themes.ts";
import { compileLibrary } from "../../tools/react-compiler/src/library.ts";
import { DOCS_SITE, PACKAGE_METADATA, REPOSITORY_URL, SOCIAL_IMAGE } from "../package-metadata.ts";
import { releaseVersion } from "../release-version.ts";
import { planEject, verifyEject, writeEject } from "./eject.ts";

export const root = resolve(import.meta.dirname, "../..");
export const NAME = "@xds/react-native";
export const HOMEPAGE = `${DOCS_SITE}/libraries/react-native/`;
const COMPONENT_COUNT = (
  JSON.parse(readFileSync(join(root, "design/components.json"), "utf8")) as {
    components: { clients: Record<string, unknown> }[];
  }
).components.filter((component) => "mobile-react-native" in component.clients).length;
export const DESCRIPTION = `Accessible React Native and Expo UI components for the xds cross-platform design system: ${COMPONENT_COUNT} touch components with DTCG tokens, WCAG themes, and adaptive glass.`;
export const KEYWORDS = [
  "design-system",
  "design-tokens",
  "components",
  "ui",
  "ui-library",
  "component-library",
  "react-native",
  "expo",
  "ios",
  "android",
  "mobile",
  "accessible",
  "wcag",
  "dtcg",
  "cross-platform",
  "xds",
];

/**
 * What an app must already have, at a version in these ranges: the support window of the
 * channel. The oldest React Native is the oldest minor release the React Native team supports,
 * and the newest its latest one; consumer.ts checks both ends, and the one the Expo SDK of the
 * template runs. The Expo modules are optional: without them the glass surfaces take their opaque
 * material.
 */
export const PEERS = {
  react: "^19.2.3",
  "react-native": ">=0.86.0 <0.90.0",
  // BottomSheet, ColorPicker, Menu, and DateRangePicker rely on RNGH v3 hooks/relations (`usePanGesture`, `requireToFail`/`block`), decoupled from the workspace pin.
  "react-native-gesture-handler": "^3.0.0",
  "react-native-safe-area-context": "^5.11.1",
  "react-native-svg": "^15.16.0",
  expo: "^58.0.25",
  "expo-blur": "^58.0.6",
  "expo-glass-effect": "^58.0.5",
  "expo-haptics": "^58.0.8",
  "expo-linear-gradient": "^58.0.4",
} as const;
export const OPTIONAL_PEERS = [
  "expo",
  "expo-blur",
  "expo-glass-effect",
  "expo-haptics",
  "expo-linear-gradient",
];

export function run(command: string, args: string[], cwd: string) {
  execFileSync(command, args, { cwd, stdio: ["ignore", "inherit", "inherit"] });
}

async function files(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
}

/** The placeholder name becomes the library's, in a file's text or in a path. */
function renamed(text: string): string {
  return text
    .replaceAll("@acme/ui-native", NAME)
    .replaceAll("acme", "xds")
    .replaceAll("Acme", "Xds")
    .replaceAll("ACME", "XDS");
}

/**
 * Compiles a workspace package's TypeScript with tsrs: the JavaScript, and the declarations with
 * their documentation. Relative imports name the files that are emitted. With `jsx`, the JSX is
 * left in the JavaScript, for React Compiler to read.
 */
export function compile(dir: string, out: string, jsx?: "preserve") {
  const tsrs = join(root, "npm/react-native/node_modules/.bin/tsrs");
  const common = ["-p", dir, "--noEmit", "false", "--rootDir", dir, "--outDir", out];
  run(
    tsrs,
    [...common, "--rewriteRelativeImportExtensions", "--declaration", "false"].concat(
      jsx ? ["--jsx", jsx] : [],
    ),
    root,
  );
  run(tsrs, [...common, "--declaration", "--emitDeclarationOnly"], root);
}

/** The preset themes as values, as `xds export-theme --format react-native` writes a theme. */
async function presets(lib: string) {
  const js = ["// The preset themes, generated from design/themes.", ""];
  const dts = [
    "// The preset themes, generated from design/themes.",
    "",
    'import type { Theme } from "./tokens/index.js";',
    "",
  ];
  for (const { name, description } of await listThemes(root)) {
    const model = await loadModel(
      join(root, "design/tokens"),
      join(root, "design/themes", `${name}.json`),
    );
    const module = emitTypeScriptTheme(model, {
      name,
      source: `${name}.json`,
      importFrom: "./tokens/index.js",
    });
    const value = module.slice(module.indexOf("export const "));
    const declaration = value.match(/^export const (\w+): Theme = /)?.[1];
    if (!declaration) throw new Error(`no theme value for ${name}`);
    js.push(`/** ${description} */`, value.replace(": Theme = ", " = ").trimEnd(), "");
    dts.push(`/** ${description} */`, `export declare const ${declaration}: Theme;`, "");
  }
  await writeFile(join(lib, "themes.js"), js.join("\n"));
  await writeFile(join(lib, "themes.d.ts"), dts.join("\n"));
}

export function readme(): string {
  const componentsDocs = `${DOCS_SITE}/components/`;
  const overviewDocs = `${DOCS_SITE}/libraries/overview/`;
  return [
    `# ${NAME}`,
    "",
    `![xds — One design system across different stacks](${SOCIAL_IMAGE})`,
    "",
    `[Documentation](${HOMEPAGE}) · [Components](${componentsDocs}) · [All libraries](${overviewDocs}) · [GitHub](${REPOSITORY_URL})`,
    "",
    `${COMPONENT_COUNT} accessible touch components for React Native and Expo apps from the [xds](${DOCS_SITE}) cross-platform design system — sharing DTCG design tokens, WCAG contrast checks, and one component contract across Web, React Native, Compose Multiplatform, Flutter, SwiftUI, and GPUI.`,
    "",
    "## Highlights",
    "",
    "- **Expo & bare React Native** — supports React Native 0.86–0.89; Expo modules (`expo-blur`, `expo-glass-effect`, `expo-linear-gradient`) are optional peers for adaptive glass surfaces, and `expo-haptics` for haptic feedback.",
    "- **Pre-compiled with React Compiler** — shipped ready to run without configuring React Compiler over `node_modules`.",
    "- **5 WCAG contrast-checked themes** — import presets from `@xds/react-native/themes` or generate custom brand themes with `npx @xds/cli export-theme --format react-native`.",
    "- **Customizable `Defaults` & `Labels`** — override component option defaults and localized accessibility strings per subtree.",
    "",
    "## Install",
    "",
    "### Expo",
    "",
    "```sh",
    "npx expo install @xds/react-native react-native-gesture-handler react-native-safe-area-context react-native-svg",
    "```",
    "",
    "### Bare React Native",
    "",
    "```sh",
    "npm install @xds/react-native react-native-gesture-handler react-native-safe-area-context react-native-svg",
    "cd ios && pod install",
    "```",
    "",
    "`@xds/react-native` wraps each `BottomSheet` modal, `SortableList`, `SwipeableRow` and `WheelPicker` in a `GestureHandlerRootView` of its own, so xds components work without wrapping the app root. If your app uses `react-native-gesture-handler` directly, or puts a `SortableList` in a page that scrolls on Android, wrap your root component in `<GestureHandlerRootView style={{ flex: 1 }}>`.",
    "",
    "## Quick start",
    "",
    "```tsx",
    'import { Button, XdsTheme } from "@xds/react-native";',
    'import { oceanTheme } from "@xds/react-native/themes";',
    "",
    "export default function App() {",
    "  return (",
    "    <XdsTheme theme={oceanTheme}>",
    '      <Button variant="primary" label="Save" onPress={save} />',
    "    </XdsTheme>",
    "  );",
    "}",
    "```",
    "",
    `See [React Native (npm)](${HOMEPAGE}) for Expo glass setup, light/dark and more-contrast modes, custom themes, and bare React Native instructions.`,
    "",
  ].join("\n");
}

/**
 * The native module's Gradle build and podspec each give the module a version, which an app's
 * build prints beside it ("Using expo modules - xds-react-native (…)") and CocoaPods lists. In
 * the source it is a scaffolded project's own module, at 0.1.0; the package sets the release
 * version, or every release would say 0.1.0. The podspec's homepage and source are the
 * scaffold's placeholders, and the package sets those too.
 */
const NATIVE_VERSIONS = {
  "android/build.gradle": /^version = '([^']*)'$/m,
  "ios/XdsGlassSettings.podspec": /^ {2}s\.version = '([^']*)'$/m,
};

/** The version each file of a built package's native module gives the module. */
export async function nativeModuleVersions(dir: string): Promise<Record<string, string>> {
  const versions: Record<string, string> = {};
  for (const [path, pattern] of Object.entries(NATIVE_VERSIONS)) {
    const text = await readFile(join(dir, path), "utf8");
    versions[path] = text.match(pattern)?.[1] ?? "none";
  }
  return versions;
}

async function stampNativeModule(target: string, version: string) {
  const edit = async (path: string, changes: [RegExp, string][]) => {
    let text = await readFile(join(target, path), "utf8");
    for (const [pattern, line] of changes) {
      // A line that moved or changed shape would leave the scaffold's value in the package.
      if (text.match(new RegExp(pattern.source, `${pattern.flags}g`))?.length !== 1) {
        throw new Error(`${path} no longer has one line that matches ${pattern}`);
      }
      text = text.replace(pattern, line);
    }
    await writeFile(join(target, path), text);
  };
  const gradle = "android/build.gradle";
  const podspec = "ios/XdsGlassSettings.podspec";
  await edit(gradle, [[NATIVE_VERSIONS[gradle], `version = '${version}'`]]);
  await edit(podspec, [
    [NATIVE_VERSIONS[podspec], `  s.version = '${version}'`],
    [/^ {2}s\.homepage = .*$/m, `  s.homepage = '${HOMEPAGE}'`],
    [
      /^ {2}s\.source = .*$/m,
      "  s.source = { :git => 'https://github.com/kjmin-dev/xds.git', :tag => \"v#{s.version}\" }",
    ],
  ]);
}

export async function buildPackage(out: string): Promise<string> {
  const version = await releaseVersion(root);
  const work = join(out, ".work");
  const target = join(out, "package");
  await rm(out, { recursive: true, force: true });
  await mkdir(work, { recursive: true });

  compile(join(root, "packages/ui-native"), join(work, "ui-native"), "preserve");
  // An app is not asked to run React Compiler over its dependencies, and most do not: the
  // components are published compiled, as the scaffolded app's Babel preset compiles them.
  await compileLibrary(join(work, "ui-native/src"));
  compile(join(root, "packages/tokens"), join(work, "tokens"));
  const lib = join(target, "lib");
  await cp(join(work, "ui-native/src"), lib, { recursive: true });
  await cp(join(work, "tokens/src"), join(lib, "tokens"), { recursive: true });
  for (const file of await files(lib)) {
    if (!/\.(js|d\.ts)$/.test(file)) continue;
    let text = await readFile(file, "utf8");
    // The tokens are inside the package: its modules are flat in lib/, beside lib/tokens/.
    if (!file.includes("/lib/tokens/")) {
      text = text
        .replaceAll('"@acme/tokens/icons-all"', '"./tokens/generated/icons-all.js"')
        .replaceAll('"@acme/tokens/icons"', '"./tokens/generated/icons.js"')
        .replaceAll('"@acme/tokens"', '"./tokens/index.js"');
    }
    // The declarations name the modules that are published, as the JavaScript does.
    text = text.replace(/((?:from|import\()\s*"\.{1,2}\/[^"]+)\.tsx?"/g, '$1.js"');
    await writeFile(file, text);
  }
  await presets(lib);

  // The native module the glass surfaces read the system's settings with. Expo's autolinking
  // links it; react-native.config.js keeps the React Native CLI's from linking it in an app
  // without Expo, where it has nothing to build against and the surfaces stay opaque.
  const native = join(root, "packages/ui-native");
  for (const dir of ["android", "ios"]) {
    await cp(join(native, dir), join(target, dir), {
      recursive: true,
      filter: (path) =>
        !/\/(build|\.gradle|\.cxx)(\/|$)/.test(path) && !path.endsWith(".gitignore"),
    });
  }
  await copyFile(join(native, "expo-module.config.json"), join(target, "expo-module.config.json"));
  await writeFile(
    join(target, "react-native.config.js"),
    [
      "// Expo's autolinking links the native module (expo-module.config.json). Without Expo it",
      "// cannot build, so the React Native CLI's autolinking leaves it out.",
      "module.exports = { dependency: { platforms: { ios: null, android: null } } };",
      "",
    ].join("\n"),
  );

  const typed = (path: string) => ({ types: `./lib/${path}.d.ts`, default: `./lib/${path}.js` });
  const manifest = {
    name: NAME,
    version,
    description: DESCRIPTION,
    keywords: KEYWORDS,
    license: PACKAGE_METADATA.license,
    homepage: HOMEPAGE,
    bugs: PACKAGE_METADATA.bugs,
    repository: { ...PACKAGE_METADATA.repository, directory: "packages/ui-native" },
    type: "module",
    main: "./lib/index.js",
    types: "./lib/index.d.ts",
    exports: {
      ".": typed("index"),
      "./icons": typed("icons"),
      "./base": typed("base"),
      "./scheme": typed("scheme"),
      "./glass": typed("glassScene"),
      "./glass-preview": typed("glassPreview"),
      "./themes": typed("themes"),
      "./tokens": typed("tokens/index"),
      "./tokens/icons": typed("tokens/generated/icons"),
      "./tokens/icons-all": typed("tokens/generated/icons-all"),
      "./package.json": "./package.json",
    },
    files: ["lib", "eject", "android", "ios", "expo-module.config.json", "react-native.config.js"],
    peerDependencies: PEERS,
    peerDependenciesMeta: Object.fromEntries(
      OPTIONAL_PEERS.map((name) => [name, { optional: true }]),
    ),
  };
  await writeFile(join(target, "package.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  await writeFile(join(target, "README.md"), readme());
  await copyFile(join(root, "LICENSE"), join(target, "LICENSE"));
  const ejectPlan = await planEject(root);
  await writeEject(ejectPlan, join(target, "eject"), version);

  // The placeholder becomes the library's name, in the text and in the paths.
  for (const file of await files(target)) {
    if ([".png", ".jar"].includes(extname(file))) continue;
    const text = await readFile(file, "utf8");
    const next = renamed(text);
    if (next !== text) await writeFile(file, next);
  }
  for (const file of (await files(target)).sort((a, b) => b.length - a.length)) {
    const path = relative(target, file);
    if (renamed(path) === path) continue;
    await mkdir(dirname(join(target, renamed(path))), { recursive: true });
    await rename(file, join(target, renamed(path)));
  }
  for (const dir of ["android/src/main/java/acme", "android/src/main/java/acme/ui"]) {
    await rm(join(target, dir), { recursive: true, force: true });
  }
  await stampNativeModule(target, version);
  await verifyEject(join(target, "eject"));
  const left: string[] = [];
  for (const file of await files(target)) {
    const text = await readFile(file, "utf8");
    if (/acme|Acme|ACME/.test(text) || /acme/i.test(relative(target, file))) left.push(file);
  }
  if (left.length > 0) {
    throw new Error(`The placeholder name is left in:\n  ${left.join("\n  ")}`);
  }
  await rm(work, { recursive: true, force: true });
  return target;
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: { out: { type: "string", default: join(root, "npm/dist/react-native") } },
  });
  const target = await buildPackage(resolve(values.out));
  console.log(`Built ${NAME} into ${target}`);
}
