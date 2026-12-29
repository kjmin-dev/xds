// Builds the Flutter library's package, ready for pub.dev:
//
//   node pub-dev/build.ts [--out <dir>] [--xds <binary>]
//
// `xds_ui`, at the release version, as the directory `flutter pub publish` uploads. It is made
// from a project that `xds create` makes from this repository under the name `xds`, so it is
// renamed from the placeholder `acme` exactly as a scaffolded project is, and carries the same
// code: the components, the tokens (`package:xds_ui/tokens.dart`), the design preview and the
// native part of the glass surfaces for Android and iOS. The library adds the preset themes as
// constants (`package:xds_ui/themes.dart`) and what pub.dev shows: a description, a README, a
// changelog, the license and the repository. The project's tests and its renderer stay out.
//
// It fails if `acme` is left in a packaged file, or if pub's own validation
// (`flutter pub publish --dry-run`) finds anything to warn about. publish.ts publishes the
// directory.

import { execFileSync } from "node:child_process";
import { copyFile, cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { root, run, xdsBinary } from "../maven/build.ts";
import { componentCount } from "../npm/component-count.ts";
import { DOCS_SITE, REPOSITORY_URL, SOCIAL_IMAGE } from "../npm/package-metadata.ts";
import { releaseVersion } from "../npm/release-version.ts";
import { dartThemeConstant, emitDartTheme } from "../tools/design-build/src/emit.ts";
import { loadModel } from "../tools/design-build/src/model.ts";
import { listThemes } from "../tools/design-build/src/themes.ts";

export const PACKAGE = "xds_ui";
const COMPONENTS = componentCount("dart-flutter");

export const DOCS = `${DOCS_SITE}/libraries/flutter/`;
export const TOPICS = ["design-system", "design-tokens", "ui", "widgets", "theme"] as const;

/** What pub.dev shows: its description must be 60 to 180 characters long. */
export const DESCRIPTION = `Cross-platform design system for Flutter on the widgets layer: ${COMPONENTS} accessible components, DTCG design tokens, and WCAG contrast-checked themes without Material or Cupertino.`;

export const README = `# xds_ui

![xds — One design system across different stacks](${SOCIAL_IMAGE})

[Documentation](${DOCS}) · [Components](${DOCS_SITE}/components/) · [All libraries](${DOCS_SITE}/libraries/overview/) · [GitHub](${REPOSITORY_URL})

${COMPONENTS} accessible Flutter components for Android and iOS from the [xds](${DOCS_SITE}) cross-platform design system — built directly on Flutter's \`widgets\` layer with no Material or Cupertino dependency, sharing DTCG design tokens, WCAG contrast checks, and one component contract across Web, React Native, Compose Multiplatform, Flutter, SwiftUI, and GPUI.

## Highlights

- **Pure \`widgets\` layer** — zero Material or Cupertino runtime dependency, so your brand stays consistent across Android and iOS.
- **${COMPONENTS} touch components** — buttons, text fields, selects, comboboxes, date/time pickers, bottom sheets, top/tab bars, dialogs, menus, tables, and toast queues.
- **WCAG contrast-checked themes** — 5 built-in presets (\`package:xds_ui/themes.dart\`) across light, dark, and more-contrast modes, plus custom brand themes via \`npx @xds/cli export-theme --format flutter\`.
- **Customizable \`Defaults\` & \`Labels\`** — override default component variants/sizes and localized accessibility strings per subtree, plus adaptive native glass surfaces.

## Install

\`\`\`sh
flutter pub add xds_ui
\`\`\`

## Quick start

\`\`\`dart
import 'package:xds_ui/xds_ui.dart';
import 'package:xds_ui/themes.dart';

void main() => runApp(
  WidgetsApp(
    color: defaultTheme.light.backgroundBase,
    builder: (context, _) => XdsTheme(
      theme: oceanTheme,
      child: Center(
        child: Button(label: 'Save', variant: ButtonVariant.primary, onPressed: () {}),
      ),
    ),
  ),
);
\`\`\`

## Entry points

- \`package:xds_ui/xds_ui.dart\` — all ${COMPONENTS} components, \`XdsTheme\`, \`Defaults\`, and \`Labels\`.
- \`package:xds_ui/tokens.dart\` — typed DTCG token models and \`defaultTheme\`.
- \`package:xds_ui/themes.dart\` — preset themes (\`indigoTheme\`, \`oceanTheme\`, \`forestTheme\`, \`plumTheme\`, \`sunsetTheme\`).
- \`package:xds_ui/preview.dart\` — full design preview screen showing every token and component.

See [Flutter (pub.dev)](${DOCS}) for light/dark and more-contrast modes, custom themes, and native glass setup.
`;

export const EXAMPLE = `# Example

Put \`XdsTheme\` above the screens, then use the components:

\`\`\`dart
import 'package:xds_ui/xds_ui.dart';

class Home extends StatelessWidget {
  const Home({super.key});

  @override
  Widget build(BuildContext context) => XdsTheme(
    child: Column(
      children: [
        const Text('Welcome', variant: TextVariant.title),
        Button(label: 'Save', variant: ButtonVariant.primary, onPressed: () {}),
      ],
    ),
  );
}
\`\`\`

[Flutter (pub.dev)](${DOCS}) shows how an app picks a mode, a preset or a theme of its own,
and gives the components defaults.
`;

/**
 * What runs Flutter outside this repository: the SDK this repository pins, called by its path.
 * mise's shims would read the projects' own mise.toml files, which mise does not trust.
 */
export function flutter(): string {
  const machine = execFileSync("flutter", ["--version", "--machine"], {
    cwd: root,
    encoding: "utf8",
  });
  const sdk = (JSON.parse(machine.slice(machine.indexOf("{"))) as { flutterRoot?: string })
    .flutterRoot;
  if (!sdk) throw new Error("flutter --version --machine names no flutterRoot");
  return join(sdk, "bin", process.platform === "win32" ? "flutter.bat" : "flutter");
}

/** A Flutter project that `xds create` makes from this repository, named as the library. */
export async function scaffold(xds: string, directory: string) {
  await rm(directory, { recursive: true, force: true });
  run(xds, ["create", directory, "--name", "xds", "--targets", "dart-flutter", "--yes"], root);
}

async function replaceIn(file: string, pairs: [from: string | RegExp, to: string][]) {
  let text = await readFile(file, "utf8");
  for (const [from, to] of pairs) {
    if (typeof from === "string" ? !text.includes(from) : !from.test(text)) {
      throw new Error(`${file} no longer contains ${String(from)}`);
    }
    text = text.replace(from, to);
  }
  await writeFile(file, text);
}

async function files(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true, recursive: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
}

/** The presets, as `xds export-theme --format flutter` writes a theme file. */
async function addPresets(project: string, directory: string) {
  const themes = join(directory, "lib/src/themes");
  await mkdir(themes, { recursive: true });
  const names = (await listThemes(project)).map((theme) => theme.name);
  for (const name of names) {
    const model = await loadModel(
      join(project, "design/tokens"),
      join(project, "design/themes", `${name}.json`),
    );
    const source = emitDartTheme(model, {
      name,
      source: `${name}.json`,
      tokensLibrary: `package:${PACKAGE}/tokens.dart`,
    }).replace(
      /^\/\/ Generated by xds from .*$/m,
      `// The ${name} preset, generated by pub-dev/build.ts from design/themes/${name}.json.`,
    );
    await writeFile(join(themes, `${name.replaceAll("-", "_")}.dart`), source);
  }
  await writeFile(
    join(directory, "lib/themes.dart"),
    [
      "/// The preset themes: what `xds export-theme --format flutter` writes for each theme file",
      "/// the library ships. Give one to the theme widget: `XdsTheme(theme: oceanTheme)`.",
      "library;",
      "",
      ...names.map(
        (name) =>
          `export 'src/themes/${name.replaceAll("-", "_")}.dart' show ${dartThemeConstant(name)};`,
      ),
      "",
    ].join("\n"),
  );
}

/** The package's manifests as pub.dev, CocoaPods and Gradle take them, at the release version. */
async function prepareManifests(directory: string, version: string) {
  await replaceIn(join(directory, "pubspec.yaml"), [
    [/^description: .*$/m, `description: ${JSON.stringify(DESCRIPTION)}`],
    [
      /^version: .*\npublish_to: none\nresolution: workspace\n/m,
      [
        `version: ${version}`,
        `homepage: ${DOCS}`,
        `repository: ${REPOSITORY_URL}`,
        `issue_tracker: ${REPOSITORY_URL}/issues`,
        `topics: [${TOPICS.join(", ")}]`,
        "",
      ].join("\n"),
    ],
    // The scaffold's tests stay out, and with them what only they need.
    [/^dev_dependencies:\n(?: {2}.*\n)+/m, ""],
  ]);
  await replaceIn(join(directory, "android/build.gradle.kts"), [
    [/^version = ".*"$/m, `version = "${version}"`],
  ]);
  await replaceIn(join(directory, `ios/${PACKAGE}.podspec`), [
    [/^ {2}s\.version = '.*'$/m, `  s.version = '${version}'`],
    [
      /^ {2}s\.summary = '.*'$/m,
      "  s.summary = 'The adaptive glass surfaces of the xds components.'",
    ],
    [/^ {2}s\.homepage = '.*'$/m, `  s.homepage = '${DOCS}'`],
    [/^ {2}s\.author = '.*'$/m, "  s.author = 'kjmin-dev'"],
  ]);
}

/** What pub.dev shows beside the code. */
async function addDocuments(directory: string, version: string) {
  await writeFile(join(directory, "README.md"), README);
  await writeFile(
    join(directory, "CHANGELOG.md"),
    [
      "# Changelog",
      "",
      `## ${version}`,
      "",
      `Every package of xds carries the same version, and [one changelog](${REPOSITORY_URL}/blob/main/CHANGELOG.md) records the changes of all of them.`,
      "",
    ].join("\n"),
  );
  await copyFile(join(root, "LICENSE"), join(directory, "LICENSE"));
  await mkdir(join(directory, "example"), { recursive: true });
  await writeFile(join(directory, "example/example.md"), EXAMPLE);
}

/** Fails if the placeholder is left in a packaged file. */
async function checkRenamed(directory: string) {
  const left: string[] = [];
  for (const file of await files(directory)) {
    if (file.split(sep).includes(".git")) continue;
    const content = await readFile(file);
    if (["acme", "Acme", "ACME"].some((word) => content.includes(word))) left.push(file);
  }
  if (left.length > 0) {
    throw new Error(`The placeholder name is left in:\n  ${left.join("\n  ")}`);
  }
}

/**
 * Makes the package a git repository of its own. pub publishes only what git does not ignore,
 * and this repository ignores dist/; in a repository of its own, the package is published by its
 * own ignore file alone. A copy that lost its hidden files, as an artifact of a workflow does,
 * gets them back.
 */
export async function ownRepository(directory: string) {
  await writeFile(join(directory, ".gitignore"), ".dart_tool/\nbuild/\npubspec.lock\n");
  execFileSync("git", ["init", "--quiet", directory]);
}

/** Builds the package into `<out>/xds_ui` and returns that directory. */
export async function buildPackage(out: string, xds: string): Promise<string> {
  const version = await releaseVersion(root);
  const project = join(out, ".work/project");
  await scaffold(xds, project);
  const ui = join(project, "flutter/ui");
  const directory = join(out, PACKAGE);
  await rm(directory, { recursive: true, force: true });
  // The library without the scaffold's tests, its renderer and their configuration.
  const left = new Set(["test", "test_render", "dart_test.yaml"]);
  await cp(ui, directory, {
    recursive: true,
    filter: (source) => !left.has(relative(ui, source).split(sep)[0] ?? ""),
  });
  await addPresets(project, directory);
  await prepareManifests(directory, version);
  await addDocuments(directory, version);
  await checkRenamed(directory);
  // The names are of another length than the placeholder's, so lines break elsewhere, and pub.dev
  // marks down a package the formatter would change.
  run(join(dirname(flutter()), "dart"), ["format", "--output", "write", "lib"], directory);

  await ownRepository(directory);
  // pub's validation, which warns of what pub.dev would refuse or mark down.
  run(flutter(), ["pub", "publish", "--dry-run"], directory);
  return directory;
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      out: { type: "string", default: join(root, "pub-dev/dist") },
      xds: { type: "string" },
    },
  });
  const out = resolve(values.out);
  await mkdir(out, { recursive: true });
  const directory = await buildPackage(out, xdsBinary(values.xds));
  console.log(`Built ${PACKAGE} into ${directory}`);
}
