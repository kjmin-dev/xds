// The Flutter library's external consumer check: what must pass before the package joins a
// release (docs/library.md, L5).
//
//   node pub-dev/consumer.ts [--skip-build] [--platforms render,android,ios] [--xds <binary>] [--full]
//
// It builds the package with build.ts, then consumes it from a new Flutter app outside this
// repository, which has nothing of xds's but its dependency on `xds_ui` at the release version,
// served from the built package in place of pub.dev's (`dependency_overrides`). With `render`,
// the app draws every page and overlay of the design preview off screen with the program a
// scaffolded project runs as `mise run //flutter:render`, and each picture is compared, pixel
// for pixel, with the scaffolded project's: the project that `xds create` makes from this
// repository under the name `xds`, as the library is named, in both color modes. Once with the
// default theme, and once with a custom theme (npm/web/consumer/brand.json, which the web
// library's check uses too): the library's app gives the theme widget the constant
// `xds export-theme --format flutter` writes, and the scaffolded project draws it with its token
// build. With `android` and `ios`, the app is built for Android and for the iOS simulator, which
// builds the package's native part from the package as pub.dev serves it.
//
// It also ejects every component of the library (`xds eject`), alone and all together, and
// analyzes the copies: an app compiles them against the names that the package exports.
//
// The platforms default to render and android, and ios on macOS. Android needs the Android SDK
// and a JDK; iOS needs Xcode. `--xds <binary>` names the CLI to scaffold and export with; by
// default it is built from this repository.

import { execFile, execFileSync } from "node:child_process";
import { cp, mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs, promisify } from "node:util";
import { lanes, runBeside, runDownloadingBeside } from "../maven/beside.ts";
import { run, xdsBinary } from "../maven/build.ts";
import { decodePng, differingPixels } from "../maven/png.ts";
import { releaseVersion } from "../npm/release-version.ts";
import { emitDart } from "../tools/design-build/src/emit.ts";
import { loadIcons } from "../tools/design-build/src/icons.ts";
import { loadLanguages } from "../tools/design-build/src/languages.ts";
import { loadLocales } from "../tools/design-build/src/locales.ts";
import { readContract, themeModel } from "../tools/design-build/src/theme-contract.ts";
import { PACKAGE, buildPackage, flutter, scaffold } from "./build.ts";

type Theme = "default" | "brand";
const THEMES: Theme[] = ["default", "brand"];
const PLATFORMS = ["render", "android", "ios"] as const;
type Platform = (typeof PLATFORMS)[number];

const { values: options } = parseArgs({
  options: {
    "skip-build": { type: "boolean", default: false },
    platforms: { type: "string" },
    xds: { type: "string" },
    quick: { type: "boolean", default: false },
    full: { type: "boolean", default: false },
  },
});
const smokeDefines = options.full ? [] : ["XDS_PREVIEW_SMOKE=true"];
const platforms = new Set<Platform>(
  (options.platforms ?? (process.platform === "darwin" ? "render,android,ios" : "render,android"))
    .split(",")
    .map((name) => {
      if (!(PLATFORMS as readonly string[]).includes(name)) {
        throw new Error(`--platforms takes ${PLATFORMS.join(", ")}, not "${name}"`);
      }
      return name as Platform;
    }),
);
if (platforms.has("ios") && process.platform !== "darwin") {
  throw new Error("The iOS build needs Xcode: leave ios out of --platforms off macOS.");
}

const root = join(import.meta.dirname, "..");
const work = join(tmpdir(), "xds-pub-dev-consumer");
const out = join(tmpdir(), "xds-pub-dev-consumer-compare");
const dist = join(root, "pub-dev/dist");
const themeFile = join(root, "npm/web/consumer/brand.json");
const variantsFile = join(root, "npm/web/consumer/variants.json");
const RENDERER = "test_render/render_preview.dart";
const HARNESS = "test/preview_harness.dart";
const flutterTool = flutter();

// ----------------------------------------------------------------------------- the consumer

/** Replaces `from` in a file of the scaffold, which must hold it exactly once. */
function rewrite(file: string, text: string, from: string, to: string): string {
  if (text.split(from).length !== 2) {
    throw new Error(`${file} no longer holds ${JSON.stringify(from)} once: change consumer.ts`);
  }
  return text.replace(from, to);
}

/**
 * A Flutter app outside the repository with the scaffold's renderer as its tests. The renderer
 * writes into the app's own build directory, and the harness gives the theme widget the custom
 * theme when `XDS_CONSUMER_BRAND` is defined.
 */
async function consumerApp(xds: string, reference: string, library: string, version: string) {
  const dir = join(work, "consumer");
  await rm(dir, { recursive: true, force: true });
  run(
    flutterTool,
    [
      "create",
      "--no-pub",
      "--org",
      "dev.xds",
      "--project-name",
      "xds_consumer",
      "--platforms",
      "android,ios",
      dir,
    ],
    work,
  );
  // The app's own sample test and lints have nothing to do with the check.
  await rm(join(dir, "test"), { recursive: true, force: true });
  await rm(join(dir, "analysis_options.yaml"), { force: true });
  const sdk = (await readFile(join(reference, "flutter/ui/pubspec.yaml"), "utf8")).match(
    /^ {2}sdk: (.+)$/m,
  )?.[1];
  if (!sdk) throw new Error("the scaffold's pubspec.yaml names no Dart SDK");
  await writeFile(
    join(dir, "pubspec.yaml"),
    `name: xds_consumer
publish_to: none
version: 0.0.0

environment:
  sdk: ${sdk}

dependencies:
  flutter:
    sdk: flutter
  flutter_localizations:
    sdk: flutter
  ${PACKAGE}: ${version}

# The package as build.ts built it, in place of pub.dev's.
dependency_overrides:
  ${PACKAGE}:
    path: ${library}

dev_dependencies:
  flutter_test:
    sdk: flutter
`,
  );
  // Run outside any project, so it is written for the published library's types.
  run(
    xds,
    [
      "export-theme",
      themeFile,
      "--name",
      "brand",
      "--format",
      "flutter",
      "--out",
      join(dir, "lib/brand.dart"),
    ],
    work,
  );
  run(
    xds,
    [
      "export-variants",
      variantsFile,
      "--name",
      "consumer",
      "--format",
      "flutter",
      "--out",
      join(dir, "lib/variants.dart"),
    ],
    work,
  );
  await writeFile(
    join(dir, "lib/main.dart"),
    `import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:${PACKAGE}/preview.dart';
import 'package:${PACKAGE}/${PACKAGE}.dart';

import 'brand.dart';

void main() => runApp(
  WidgetsApp(
    color: defaultTheme.light.backgroundBase,
    localizationsDelegates: const [GlobalWidgetsLocalizations.delegate],
    pageRouteBuilder: <T>(settings, builder) => PageRouteBuilder<T>(
      settings: settings,
      pageBuilder: (context, _, _) => builder(context),
    ),
    builder: (context, navigator) =>
        XdsTheme(theme: brandTheme, child: navigator!),
    home: DesignPreview(
      location: Uri.parse('/design'),
      onBack: () {},
      onToggleTheme: () {},
    ),
  ),
);
`,
  );

  const ui = join(reference, "flutter/ui");
  await mkdir(join(dir, "test"), { recursive: true });
  await mkdir(join(dir, "test_render"), { recursive: true });
  const renderer = await readFile(join(ui, RENDERER), "utf8");
  await writeFile(
    join(dir, RENDERER),
    rewrite(RENDERER, renderer, "Directory('../build/preview')", "Directory('build/preview')"),
  );
  let harness = await readFile(join(ui, HARNESS), "utf8");
  harness = rewrite(
    HARNESS,
    harness,
    "        final themed = XdsTheme(\n",
    "        final themed = XdsTheme(\n" +
      "          theme: const bool.fromEnvironment('XDS_CONSUMER_BRAND')\n" +
      "              ? brandTheme\n" +
      "              : null,\n",
  );
  harness = rewrite(
    HARNESS,
    harness,
    `import 'package:${PACKAGE}/${PACKAGE}.dart';\n`,
    `import 'package:${PACKAGE}/${PACKAGE}.dart';\nimport 'package:xds_consumer/brand.dart';\n`,
  );
  await writeFile(join(dir, HARNESS), harness);
  await writeFile(
    join(dir, "test/variants_consumer_test.dart"),
    `import 'package:flutter_test/flutter_test.dart';
import 'package:${PACKAGE}/${PACKAGE}.dart';
import 'package:xds_consumer/variants.dart';

void main() {
  testWidgets('exported custom variants render across light, dark, and more-contrast modes', (
    tester,
  ) async {
    Future<Color?> backgroundFor(Brightness brightness, Contrast contrast) async {
      await tester.pumpWidget(
        Directionality(
          textDirection: TextDirection.ltr,
          child: XdsTheme(
            brightness: brightness,
            contrast: contrast,
            input: Input.pointer,
            child: Defaults(
              value: const ComponentDefaults(
                button: ButtonDefaults(variant: ConsumerVariants.promotion),
              ),
              child: Column(
                children: [
                  Button(label: 'Upgrade', onPressed: () {}),
                  IconButton(
                    icon: IconName.trash,
                    label: 'Delete',
                    variant: ConsumerVariants.ghostDanger,
                    onPressed: () {},
                  ),
                ],
              ),
            ),
          ),
        ),
      );
      final container = tester.widget<Container>(find.byType(Container).first);
      return (container.decoration! as BoxDecoration).color;
    }

    expect(await backgroundFor(Brightness.light, Contrast.standard), const Color(0xFFB45309));
    expect(await backgroundFor(Brightness.dark, Contrast.standard), const Color(0xFFFBBF24));
    expect(await backgroundFor(Brightness.dark, Contrast.more), const Color(0xFFFDE047));

    TextDirection? observedDir;
    BuiltInLabels? observedLabels;
    await tester.pumpWidget(
      Labels(
        locale: 'ar-SA',
        applyDirection: true,
        child: XdsTheme(
          brightness: Brightness.light,
          child: Defaults(
            value: const ComponentDefaults(
              badge: BadgeDefaults(tone: ConsumerVariants.betaBadge),
              banner: BannerDefaults(tone: ConsumerVariants.announcementBanner),
              card: CardDefaults(variant: ConsumerVariants.featuredCard),
              chip: ChipDefaults(variant: ConsumerVariants.filterAccentChip),
              text: TextDefaults(variant: ConsumerVariants.eyebrowText),
            ),
            child: Builder(
              builder: (context) {
                observedDir = Directionality.of(context);
                observedLabels = Labels.of(context);
                return Column(
                  children: [
                    const Badge(label: 'Beta'),
                    const Banner(message: 'Update'),
                    const Card(title: 'Featured', child: Text('Content')),
                    Chip(label: 'Accent', selected: true, onPressed: () {}),
                    const Text('Eyebrow'),
                  ],
                );
              },
            ),
          ),
        ),
      ),
    );
    expect(observedDir, TextDirection.rtl);
    expect(observedLabels?.dismiss, 'تجاهل');
    expect(ConsumerVariants.cardVariants.length, 1);
    expect(ConsumerVariants.chipVariants.length, 1);
    final badgeBox = tester.widget<Container>(
      find.descendant(of: find.byType(Badge), matching: find.byType(Container)).first,
    );
    expect((badgeBox.decoration! as BoxDecoration).color, const Color(0xFFEEF2FF));
    final bannerBox = tester.widget<Container>(
      find.descendant(of: find.byType(Banner), matching: find.byType(Container)).first,
    );
    expect((bannerBox.decoration! as BoxDecoration).color, const Color(0xFFEFF6FF));
  });
}
`,
  );
  run(flutterTool, ["pub", "get"], dir);
  return dir;
}

// ----------------------------------------------------------------------------- comparing

let differences = 0;

async function pictures(dir: string): Promise<Map<string, Buffer>> {
  const found = new Map<string, Buffer>();
  for (const name of (await readdir(dir)).filter((file) => file.endsWith(".png")).sort()) {
    found.set(name, await readFile(join(dir, name)));
  }
  return found;
}

/** Compares two sets of pictures by name; a picture that differs is kept, both sides of it. */
async function compare(
  label: string,
  scaffolded: Map<string, Buffer>,
  library: Map<string, Buffer>,
) {
  const where = join(out, label.replaceAll(/\W+/g, "-"));
  let differ = 0;
  for (const [name, picture] of scaffolded) {
    const other = library.get(name);
    if (other?.equals(picture)) continue;
    // The same pixels may be encoded differently; only the pixels count.
    const pixels = other && differingPixels(decodePng(picture), decodePng(other));
    if (pixels === 0) continue;
    differ++;
    await mkdir(where, { recursive: true });
    await writeFile(join(where, `scaffold-${name}`), picture);
    if (other) await writeFile(join(where, `library-${name}`), other);
    const how = !other
      ? "is missing"
      : pixels === undefined
        ? "differs in size"
        : `differs in ${pixels} pixels`;
    console.log(`  ${label}: ${name} ${how}`);
  }
  for (const name of library.keys()) {
    if (!scaffolded.has(name)) {
      differ++;
      console.log(`  ${label}: ${name} is drawn by the library only`);
    }
  }
  differences += differ;
  console.log(`${label}: ${scaffolded.size} pictures compared, ${differ} differ`);
}

/**
 * Fails the run when the custom theme changed none of the library's pictures: the comparison
 * would then show only that both sides ignore it.
 */
function checkThemed(drawn: Map<Theme, Map<string, Buffer>>) {
  const plain = drawn.get("default") ?? new Map<string, Buffer>();
  const branded = drawn.get("brand") ?? new Map<string, Buffer>();
  const same = [...plain].filter(([name, picture]) => branded.get(name)?.equals(picture));
  console.log(`the custom theme changes ${plain.size - same.length} of ${plain.size} pictures`);
  if (same.length === plain.size) {
    differences++;
    console.log("  the custom theme changed nothing");
  }
}

// The checks of the package need nothing of each other. A `flutter test` and an Android build each
// keep a core or two busy.
const beside = lanes(3);

/** Draws the design preview with the program at `RENDERER` in `dir`, into a clean directory. */
async function render(dir: string, output: string, defines: string[] = []) {
  await rm(output, { recursive: true, force: true });
  await beside(() =>
    runBeside(
      flutterTool,
      ["test", "--no-pub", ...defines.map((d) => `--dart-define=${d}`), RENDERER],
      dir,
    ),
  );
  return pictures(output);
}

/**
 * Compiles what `xds eject` copies into an app: each component alone, as an app takes one, and all
 * of them together. Each set is a directory of one package, so that Dart analyzes them once.
 */
async function checkEjected(xds: string, library: string) {
  const app = join(work, "ejected");
  const pubspec = [
    "name: ejected",
    "publish_to: none",
    "environment:",
    "  sdk: ^3.14.0",
    "dependencies:",
    "  flutter:",
    "    sdk: flutter",
    `  ${PACKAGE}:`,
    `    path: ${JSON.stringify(library)}`,
    "",
  ].join("\n");
  const listed = JSON.parse(
    execFileSync(xds, ["components", "--client", "dart-flutter", "--json"], {
      cwd: root,
      encoding: "utf8",
    }),
  ) as { components: { name: string }[] };
  const sets = [...listed.components.map(({ name }) => name), "--all"];
  await mkdir(join(app, "lib"), { recursive: true });
  await writeFile(join(app, "pubspec.yaml"), pubspec);
  // Each run of the CLI unpacks the whole template it carries, on one core.
  const ejecting = lanes(availableParallelism());
  await Promise.all(
    sets.map((set) =>
      ejecting(async () => {
        // `xds eject` keeps a record of what an app has ejected, so each set is an app of its own.
        const one = join(work, "ejected-from", set.replace("--", ""));
        await mkdir(one, { recursive: true });
        await writeFile(join(one, "pubspec.yaml"), pubspec);
        await promisify(execFile)(xds, ["eject", set, "--library", "flutter", "--json"], {
          cwd: one,
        });
        await rename(
          join(one, "lib/components/xds"),
          join(app, "lib", set.replace("--", "").toLowerCase()),
        );
      }),
    ),
  );
  await beside(async () => {
    await runBeside(flutterTool, ["pub", "get"], app);
    await runBeside(flutterTool, ["analyze", "--no-pub", "--no-fatal-infos"], app);
  });
  console.log(`The copies of ${sets.length - 1} components compile, alone and together.`);
}

// ----------------------------------------------------------------------------- the run

const version = await releaseVersion(root);
const xds = xdsBinary(options.xds);
const library = options["skip-build"] ? join(dist, PACKAGE) : await buildPackage(dist, xds);
await rm(work, { recursive: true, force: true });
await rm(out, { recursive: true, force: true });
await mkdir(work, { recursive: true });

// The scaffolded project, named as the library is.
const reference = join(work, "scaffold");
await scaffold(xds, reference);
run(flutterTool, ["pub", "get", "--enforce-lockfile"], join(reference, "flutter"));
const consumer = await consumerApp(xds, reference, library, version);

/** Draws the preview with the package and with the scaffold, and compares each theme's pictures. */
async function checkPictures() {
  // The custom theme as the scaffold's token build writes it.
  const tokensFile = join(reference, "flutter/ui/lib/src/tokens/tokens.g.dart");
  const defaultTokens = await readFile(tokensFile, "utf8");
  const brandModel = await themeModel(
    reference,
    JSON.parse(await readFile(themeFile, "utf8")),
    await readContract(reference),
  );
  brandModel.icons = await loadIcons(join(reference, "design/icons"));
  brandModel.locales = await loadLocales(reference);
  brandModel.languages = await loadLanguages(reference);
  const brandTokens = emitDart(brandModel);

  // Each app draws one theme after the other, into one directory, beside the other app.
  const drawScaffold = async () => {
    const drawn = new Map<Theme, Map<string, Buffer>>();
    for (const theme of THEMES) {
      await writeFile(tokensFile, theme === "brand" ? brandTokens : defaultTokens);
      drawn.set(
        theme,
        await render(
          join(reference, "flutter/ui"),
          join(reference, "flutter/build/preview"),
          smokeDefines,
        ),
      );
    }
    await writeFile(tokensFile, defaultTokens);
    return drawn;
  };
  const drawLibrary = async () => {
    const drawn = new Map<Theme, Map<string, Buffer>>();
    for (const theme of THEMES) {
      drawn.set(
        theme,
        await render(consumer, join(consumer, "build/preview"), [
          ...smokeDefines,
          ...(theme === "brand" ? ["XDS_CONSUMER_BRAND=true"] : []),
        ]),
      );
    }
    await beside(() =>
      runBeside(flutterTool, ["test", "--no-pub", "test/variants_consumer_test.dart"], consumer),
    );
    return drawn;
  };
  const [scaffolded, drawn] = await Promise.all([drawScaffold(), drawLibrary()]);
  for (const theme of THEMES) {
    await compare(
      `${theme} theme`,
      scaffolded.get(theme) ?? new Map(),
      drawn.get(theme) ?? new Map(),
    );
  }
  checkThemed(drawn);
}

/**
 * Builds the app, which shows the design preview in the custom theme: this compiles the package's
 * Dart with the app's, and its Android or iOS part as an app consumes it. In a copy of the app,
 * since `flutter test` writes to the same build directory beside it.
 */
async function buildApp(platform: "android" | "ios", args: string[]) {
  const app = join(work, `consumer-${platform}`);
  await cp(consumer, app, { recursive: true });
  await beside(() =>
    runDownloadingBeside(flutterTool, ["build", ...args, "--debug", "--no-pub"], app),
  );
  console.log(
    `The app builds for ${platform === "ios" ? "the iOS simulator" : "Android"} with the package.`,
  );
}

await Promise.all([
  // The longest first. The package has no machine code of its own, so an app for one kind of
  // processor shows as much as one for all of them.
  platforms.has("android") && buildApp("android", ["apk", "--target-platform", "android-arm64"]),
  platforms.has("ios") && buildApp("ios", ["ios", "--simulator"]),
  platforms.has("render") && checkPictures(),
  checkEjected(xds, library),
]);

if (differences > 0) {
  console.error(`The library differs from the scaffold; both sides are in ${out}`);
  process.exit(1);
}
console.log("The Flutter library draws the design preview as the scaffolded project does.");
