// The SwiftUI/UIKit library's external consumer check: what must pass before the Swift package
// joins a release (docs/library.md).
//
//   node swift-pm/consumer.ts [--skip-build] [--full] [--xds <binary>]
//
// It builds the Swift package with build.ts, then consumes it from a new Swift package outside
// this repository whose `XdsConsumer` library target depends only on `XdsUI`, `XdsThemes`, and
// `XdsUIPreview` via local package path (compiled with `ENABLE_TESTABILITY=NO`). Both the consumer
// and a freshly scaffolded `xds create --name ref --targets ios-swiftui` project render the design
// preview, overlays, contrasts, and glass tiers with the iOS Simulator's runtime, on a device that
// is not booted (swift/scripts/run.ts)—once with the default theme and once with
// `npm/web/consumer/brand.json` (exported via `xds export-theme --format swift` for the consumer
// and compiled via `emitSwiftTheme` for the scaffold)—and every picture is compared pixel by pixel.
//
// Smoke mode verifies in Node that the scaffolded Swift sources match `swift/ui/Sources` after
// placeholder renaming, and links the scaffold's renderer against the `AcmeUI.o` and
// `AcmeUIPreview.o` that `check:swift` left in `swift/build/DerivedData` when it built them from
// the same sources, or against ones it builds there.

import { execFile, execFileSync } from "node:child_process";
import { cp, mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { availableParallelism, tmpdir } from "node:os";
import { basename, join, relative, sep } from "node:path";
import { parseArgs, promisify } from "node:util";
import { run, xdsBinary } from "../maven/build.ts";
import { decodePng, differingPixels } from "../maven/png.ts";
import {
  all,
  buildForSimulator,
  hostSimulatorArch,
  libraryProducts,
  pickSimulator,
  runTests,
  simulatorProducts,
} from "../swift/scripts/run.ts";
import { emitSwiftTheme } from "../tools/design-build/src/emit.ts";
import { loadIcons } from "../tools/design-build/src/icons.ts";
import { readContract, themeModel } from "../tools/design-build/src/theme-contract.ts";
import { PACKAGE_DIR, buildPackage } from "./build.ts";

const execFileAsync = promisify(execFile);

type Theme = "default" | "brand";
const THEMES: Theme[] = ["default", "brand"];

const { values: options } = parseArgs({
  options: {
    "skip-build": { type: "boolean", default: false },
    quick: { type: "boolean", default: false },
    full: { type: "boolean", default: false },
    xds: { type: "string" },
  },
});
const smoke = !options.full;

if (process.platform !== "darwin") {
  throw new Error("The SwiftUI consumer check needs Xcode and the iOS Simulator: run on macOS.");
}

const root = join(import.meta.dirname, "..");
const work = join(tmpdir(), "xds-swift-pm-consumer");
const out = join(tmpdir(), "xds-swift-pm-consumer-compare");
const dist = join(root, "swift-pm/dist");
const themeFile = join(root, "npm/web/consumer/brand.json");
const variantsFile = join(root, "npm/web/consumer/variants.json");
const REF_RENDERER = "swift/ui/Tests/RefUIRenderTests/RenderPreviewTests.swift";
const REF_CONTAINERS = "swift/ui/Sources/RefUIPreview/Sections/ContainersSection.swift";

function rewrite(file: string, text: string, from: string, to: string): string {
  if (text.split(from).length !== 2) {
    throw new Error(`${file} no longer holds ${JSON.stringify(from)} once: update consumer.ts`);
  }
  return text.replace(from, to);
}

function dualThemeRenderer(
  renderer: string,
  className: string,
  defaultEnvKey: string,
  brandEnvKey: string,
  brandConstant: string,
  extraBody = "",
): string {
  const renamed = rewrite(
    REF_RENDERER,
    renderer,
    "final class RenderPreviewTests: XCTestCase {",
    `final class ${className}: XCTestCase {`,
  );
  return rewrite(
    REF_RENDERER,
    renamed,
    `    func testRenderDesignPreview() throws {
        let out = outputDirectory()
        let quick = ProcessInfo.processInfo.environment["XDS_PREVIEW_QUICK"] == "1"
        try renderAll(to: out, theme: nil, quick: quick)
    }`,
    `    func testRenderDesignPreview() throws {${extraBody}
        let env = ProcessInfo.processInfo.environment
        let quick = env["XDS_PREVIEW_QUICK"] == "1"
        if let defaultOut = env["${defaultEnvKey}"], !defaultOut.isEmpty {
            try renderAll(
                to: URL(fileURLWithPath: defaultOut, isDirectory: true),
                theme: nil,
                quick: quick
            )
        }
        if let brandOut = env["${brandEnvKey}"], !brandOut.isEmpty {
            try renderAll(
                to: URL(fileURLWithPath: brandOut, isDirectory: true),
                theme: ${brandConstant},
                quick: quick
            )
        }
    }`,
  );
}

async function listFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .sort();
}

function renameAcmeToRef(input: string): string {
  return input.replaceAll("Acme", "Ref").replaceAll("ACME", "REF").replaceAll("acme", "ref");
}

/**
 * Verifies that `xds create --name ref --targets ios-swiftui` produced the exact Swift source tree
 * of `swift/ui/Sources` after placeholder renaming, so linking against prebuilt `AcmeUI.o` and
 * `AcmeUIPreview.o` tests the identical code while still catching any `xds create` regression.
 */
async function verifyScaffoldMatchesTemplate(templateRoot: string, scaffoldRoot: string) {
  const templateSources = join(templateRoot, "swift/ui/Sources");
  const scaffoldSources = join(scaffoldRoot, "swift/ui/Sources");
  const expectedFiles = await listFiles(templateSources);
  const actualFiles = await listFiles(scaffoldSources);
  const expectedRel = expectedFiles.map((file) =>
    renameAcmeToRef(relative(templateSources, file).split(sep).join("/")),
  );
  const actualRel = actualFiles.map((file) => relative(scaffoldSources, file).split(sep).join("/"));
  if (JSON.stringify(expectedRel) !== JSON.stringify(actualRel)) {
    throw new Error("Scaffolded Swift source file list differs from swift/ui/Sources.");
  }
  for (const [index, expectedFile] of expectedFiles.entries()) {
    const actualFile = actualFiles[index];
    if (!actualFile) {
      throw new Error("Scaffolded Swift source file list differs from swift/ui/Sources.");
    }
    const templateText = renameAcmeToRef(await readFile(expectedFile, "utf8"));
    const scaffoldText = await readFile(actualFile, "utf8");
    if (templateText !== scaffoldText) {
      throw new Error(`Scaffolded ${actualRel[index]} differs from renamed template source.`);
    }
  }
}

/** Does `work` for every item, with as many of them at once as there are cores. */
async function forEach<Item>(items: Item[], work: (item: Item) => Promise<void>) {
  const left = items.values();
  await Promise.all(
    Array.from({ length: availableParallelism() }, async () => {
      for (const item of left) await work(item);
    }),
  );
}

/** The target of the copies of all components, which the consumer compiles and links whole. */
const EJECTED_ALL = "XdsEjected_all";

/** Where `xds eject` puts the copies it makes in a directory. */
const COPIES = "Sources/Components/Xds";

/**
 * Ejects every SwiftUI component on its own, each into a directory of the returned ones, and all of
 * them together into the source directory of the target `EJECTED_ALL` inside `consumerDir`.
 */
async function ejectComponents(xds: string, consumerDir: string): Promise<string[]> {
  const listed = JSON.parse(
    execFileSync(xds, ["components", "--client", "ios-swiftui", "--json"], {
      cwd: root,
      encoding: "utf8",
    }),
  ) as { components: { name: string }[] };
  const names = listed.components.map(({ name }) => name);
  const eject = async (what: string, directory: string) => {
    await rm(directory, { recursive: true, force: true });
    await mkdir(directory, { recursive: true });
    await execFileAsync(xds, ["eject", what, "--library", "swift", "--json"], { cwd: directory });
  };
  const all = join(work, "ejected-all");
  const alone = (name: string) => join(work, "ejected", name);
  await forEach(["--all", ...names], (what) => eject(what, what === "--all" ? all : alone(what)));
  await rename(join(all, COPIES), join(consumerDir, "Sources", EJECTED_ALL));
  return names.map(alone);
}

/**
 * Compiles the copies of each component as a module of its own that finds `XdsUI` and nothing else,
 * through every diagnostic of the compiler. Machine code is made of them once, in `EJECTED_ALL`,
 * so their files have to be the ones that are in it.
 */
async function checkEjectedAlone(directories: string[], consumerDir: string, derived: string) {
  const modules = join(work, "ejected-modules");
  await mkdir(modules, { recursive: true });
  await cp(
    join(simulatorProducts(derived), "XdsUI.swiftmodule"),
    join(modules, "XdsUI.swiftmodule"),
    { recursive: true },
  );
  await forEach(directories, async (directory) => {
    const name = basename(directory);
    const files = (await readdir(join(directory, COPIES))).sort();
    for (const file of files) {
      const [own, shared] = await Promise.all([
        readFile(join(directory, COPIES, file)),
        readFile(join(consumerDir, "Sources", EJECTED_ALL, file)),
      ]);
      if (!own.equals(shared)) {
        throw new Error(`xds eject ${name} writes another ${file} than --all: update consumer.ts`);
      }
    }
    await execFileAsync(
      "xcrun",
      [
        "--sdk",
        "iphonesimulator",
        "swiftc",
        "-emit-sil",
        "-whole-module-optimization",
        "-module-name",
        `XdsEjected_${name}`,
        "-swift-version",
        "6",
        "-target",
        `${hostSimulatorArch()}-apple-ios17.0-simulator`,
        "-I",
        modules,
        "-module-cache-path",
        join(derived, "ModuleCache.noindex"),
        "-o",
        "/dev/null",
        ...files,
      ],
      { cwd: join(directory, COPIES) },
    );
  });
}

/**
 * Creates an external Swift package whose `XdsConsumer` library target depends strictly on the
 * published `XdsUI`, `XdsThemes`, and `XdsUIPreview` products, while its test target renders both
 * the scaffold and the published library in a single XCTest session.
 */
async function createConsumerPackage(
  xds: string,
  reference: string,
  library: string,
  prebuiltAcmeProducts: string | null,
  scaffoldBrandSource: string,
) {
  const dir = join(work, "consumer");
  const scaffoldUi = join(reference, "swift/ui");
  const scaffoldPkgId = basename(scaffoldUi);
  await rm(dir, { recursive: true, force: true });
  await mkdir(join(dir, "Sources/XdsConsumer"), { recursive: true });
  await mkdir(join(dir, "Tests/XdsConsumerRenderTests"), { recursive: true });

  const ejected = await ejectComponents(xds, dir);

  const extraPackageDep = prebuiltAcmeProducts
    ? ""
    : `\n        .package(path: ${JSON.stringify(scaffoldUi)}),`;
  const extraTestDeps = prebuiltAcmeProducts
    ? ""
    : `\n                .product(name: "RefUI", package: "${scaffoldPkgId}"),\n                .product(name: "RefUIPreview", package: "${scaffoldPkgId}"),`;
  const extraTestSettings = prebuiltAcmeProducts
    ? `,
            swiftSettings: [
                .unsafeFlags(["-I", ${JSON.stringify(prebuiltAcmeProducts)}]),
            ],
            linkerSettings: [
                .unsafeFlags([
                    "-Xlinker", ${JSON.stringify(join(prebuiltAcmeProducts, "AcmeUI.o"))},
                    "-Xlinker", ${JSON.stringify(join(prebuiltAcmeProducts, "AcmeUIPreview.o"))},
                ]),
            ]`
    : "";

  await writeFile(
    join(dir, "Package.swift"),
    `// swift-tools-version: 6.0

import PackageDescription

let package = Package(
    name: "XdsConsumer",
    platforms: [.iOS(.v17)],
    products: [
        .library(name: "XdsConsumer", targets: ["XdsConsumer"]),
    ],
    dependencies: [
        .package(path: ${JSON.stringify(library)}),${extraPackageDep}
    ],
    targets: [
        .target(
            name: "XdsConsumer",
            dependencies: [
                .product(name: "XdsUI", package: "${PACKAGE_DIR}"),
                .product(name: "XdsThemes", package: "${PACKAGE_DIR}"),
                .product(name: "XdsUIPreview", package: "${PACKAGE_DIR}"),
                "${EJECTED_ALL}",
            ]
        ),
        .target(
            name: "${EJECTED_ALL}",
            dependencies: [
                .product(name: "XdsUI", package: "${PACKAGE_DIR}"),
            ]
        ),
        .testTarget(
            name: "XdsConsumerRenderTests",
            dependencies: [
                "XdsConsumer",
                .product(name: "XdsUI", package: "${PACKAGE_DIR}"),
                .product(name: "XdsUIPreview", package: "${PACKAGE_DIR}"),${extraTestDeps}
            ]${extraTestSettings}
        ),
    ]
)
`,
  );

  // Export the custom theme outside any project so it targets the published `XdsUI` module.
  run(
    xds,
    [
      "export-theme",
      themeFile,
      "--name",
      "brand",
      "--format",
      "swift",
      "--out",
      join(dir, "Sources/XdsConsumer/BrandTheme.swift"),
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
      "swift",
      "--out",
      join(dir, "Sources/XdsConsumer/ConsumerVariants.swift"),
    ],
    work,
  );

  await writeFile(
    join(dir, "Sources/XdsConsumer/ConsumerView.swift"),
    `import SwiftUI
import XdsThemes
import XdsUI
import XdsUIPreview

public struct ConsumerRootView: View {
    public init() {}

    public var body: some View {
        XdsTheme(theme: .brand) {
            XdsLabels(locale: "ar-SA", applyDirection: true) {
                XdsDefaults(
                    ComponentDefaults(
                        badge: BadgeDefaults(tone: .beta),
                        banner: BannerDefaults(tone: .announcement),
                        button: ButtonDefaults(variant: .promotion),
                        card: CardDefaults(variant: .featured),
                        chip: ChipDefaults(variant: .filterAccent),
                        text: TextDefaults(variant: .eyebrow)
                    )
                ) {
                    VStack {
                        XdsButton("Upgrade", variant: .promotion) {}
                        XdsIconButton(icon: .trash, label: "Delete", variant: .ghostDanger) {}
                        XdsBadge("Beta", tone: .beta)
                        XdsBanner("Release 1.4", tone: .announcement)
                        XdsCard(variant: .custom(.featured), title: "Featured") {
                            XdsText("Featured content")
                        }
                        XdsChip("Accent", variant: .filterAccent, selected: true) {}
                        XdsText("Eyebrow", variant: .eyebrow)
                        let _ = (ConsumerVariants.cardVariants, ConsumerVariants.chipVariants)
                        DesignPreview(
                            extraButtonVariants: ConsumerVariants.buttonVariants,
                            locale: "ar-SA"
                        )
                    }
                }
            }
        }
    }
}
`,
  );

  const refRenderer = await readFile(join(reference, REF_RENDERER), "utf8");
  let scaffoldBase = refRenderer;
  if (prebuiltAcmeProducts) {
    scaffoldBase = rewrite(
      REF_RENDERER,
      scaffoldBase,
      "import RefUI\nimport RefUIPreview\n",
      "import AcmeUI\nimport AcmeUIPreview\n",
    );
    scaffoldBase = rewrite(
      REF_RENDERER,
      scaffoldBase,
      "let wrapped = RefTheme(",
      "let wrapped = AcmeTheme(",
    );
    scaffoldBase = rewrite(
      REF_RENDERER,
      scaffoldBase,
      ".environment(\\.refInlineOverlays, true)",
      ".environment(\\.acmeInlineOverlays, true)",
    );
    await writeFile(
      join(dir, "Tests/XdsConsumerRenderTests/ScaffoldBrandTheme.swift"),
      scaffoldBrandSource,
    );
  }
  const scaffoldRenderer = dualThemeRenderer(
    scaffoldBase,
    "ScaffoldRenderPreviewTests",
    "XDS_SCAFFOLD_OUT_DEFAULT",
    "XDS_SCAFFOLD_OUT_BRAND",
    "scaffoldBrandTheme",
  );

  let librarySource = rewrite(
    REF_RENDERER,
    refRenderer,
    "import RefUI\nimport RefUIPreview\n",
    "import XdsConsumer\nimport XdsUI\nimport XdsUIPreview\n",
  );
  librarySource = rewrite(
    REF_RENDERER,
    librarySource,
    "let wrapped = RefTheme(",
    "let wrapped = XdsTheme(",
  );
  librarySource = rewrite(
    REF_RENDERER,
    librarySource,
    ".environment(\\.refInlineOverlays, true)",
    ".environment(\\.xdsInlineOverlays, true)",
  );
  const libraryRenderer = dualThemeRenderer(
    librarySource,
    "LibraryRenderPreviewTests",
    "XDS_LIBRARY_OUT_DEFAULT",
    "XDS_LIBRARY_OUT_BRAND",
    "brandTheme",
    "\n        _ = ConsumerRootView()",
  );

  await writeFile(
    join(dir, "Tests/XdsConsumerRenderTests/ScaffoldRenderPreviewTests.swift"),
    scaffoldRenderer,
  );
  await writeFile(
    join(dir, "Tests/XdsConsumerRenderTests/LibraryRenderPreviewTests.swift"),
    libraryRenderer,
  );
  return { dir, ejected };
}

let differences = 0;

async function pictures(dir: string): Promise<Map<string, Buffer>> {
  const found = new Map<string, Buffer>();
  for (const name of (await readdir(dir)).filter((file) => file.endsWith(".png")).sort()) {
    found.set(name, await readFile(join(dir, name)));
  }
  return found;
}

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

function checkThemed(drawn: Map<Theme, Map<string, Buffer>>) {
  const plain = drawn.get("default") ?? new Map<string, Buffer>();
  const branded = drawn.get("brand") ?? new Map<string, Buffer>();
  const both = [...plain].filter(([name]) => branded.has(name));
  const same = both.filter(([name, picture]) => branded.get(name)?.equals(picture));
  console.log(`the custom theme changes ${both.length - same.length} of ${both.length} pictures`);
  if (same.length === both.length) {
    differences++;
    console.log("  the custom theme changed nothing");
  }
}

// ----------------------------------------------------------------------------- the run

const xds = xdsBinary(options.xds);
await rm(work, { recursive: true, force: true });
await rm(out, { recursive: true, force: true });
await mkdir(work, { recursive: true });

// Scaffold under `--name ref` to verify `xds create` output and avoid module name collisions.
const reference = join(work, "scaffold");
run(xds, ["create", reference, "--name", "ref", "--targets", "ios-swiftui", "--yes"], root);
await verifyScaffoldMatchesTemplate(root, reference);

const prebuiltAcmeProducts = smoke
  ? await libraryProducts(
      join(root, "swift/ui"),
      process.env.XDS_SWIFT_DERIVED_DATA ?? join(root, "swift/build/DerivedData"),
      "AcmeUI-Package",
    )
  : null;

if (!prebuiltAcmeProducts) {
  // Keep the two accordion specimen strings that mention the module name identical to `XdsUI` so
  // `--full` pixel comparison across all 52 screens sees identical copy.
  const containersPath = join(reference, REF_CONTAINERS);
  let containersText = await readFile(containersPath, "utf8");
  containersText = rewrite(
    REF_CONTAINERS,
    containersText,
    '"Can UIKit apps use RefUI?"',
    '"Can UIKit apps use XdsUI?"',
  );
  containersText = rewrite(
    REF_CONTAINERS,
    containersText,
    '"Yes, via RefHostingController or UIHostingConfiguration."',
    '"Yes, via XdsHostingController or UIHostingConfiguration."',
  );
  await writeFile(containersPath, containersText);
}

const brandModel = await themeModel(
  reference,
  JSON.parse(await readFile(themeFile, "utf8")),
  await readContract(reference),
);
brandModel.icons = await loadIcons(join(reference, "design/icons"));
const scaffoldBrandSource = emitSwiftTheme(brandModel, {
  name: "scaffold-brand",
  source: "brand.json",
  tokensModule: prebuiltAcmeProducts ? "AcmeUI" : "RefUI",
});
if (!prebuiltAcmeProducts) {
  await writeFile(
    join(reference, "swift/ui/Sources/RefUIPreview/ScaffoldBrandTheme.swift"),
    scaffoldBrandSource,
  );
}

const library = join(dist, PACKAGE_DIR);
const [{ dir: consumer, ejected }] = await Promise.all([
  createConsumerPackage(xds, reference, library, prebuiltAcmeProducts, scaffoldBrandSource),
  options["skip-build"] ? undefined : buildPackage(dist, xds),
]);
const derived = join(process.env.XDS_SWIFT_CONSUMER_DERIVED ?? work, "derived");

const scaffoldDefaultOut = join(work, "scaffold-default");
const scaffoldBrandOut = join(work, "scaffold-brand");
const libraryDefaultOut = join(work, "library-default");
const libraryBrandOut = join(work, "library-brand");
for (const dir of [scaffoldDefaultOut, scaffoldBrandOut, libraryDefaultOut, libraryBrandOut]) {
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
}

const [device] = await Promise.all([
  pickSimulator(),
  buildForSimulator("XdsConsumer", consumer, derived, ["ENABLE_TESTABILITY=NO"]),
]);
console.log("The external consumer builds for the iOS Simulator with XdsUI.");
await checkEjectedAlone(ejected, consumer, derived);
console.log(`The copies of ${ejected.length} components compile, alone and together.`);

/** The pictures of one side in one theme, each in a process of its own. */
const render = (side: string, tests: string, variable: string, directory: string) =>
  runTests(device, {
    name: side,
    bundle: join(simulatorProducts(derived), "XdsConsumerRenderTests.xctest"),
    only: [tests],
    env: { [variable]: directory, XDS_PREVIEW_QUICK: smoke ? "1" : "" },
  });
const [scaffoldTests, libraryTests] = ["ScaffoldRenderPreviewTests", "LibraryRenderPreviewTests"];
await all([
  render("Scaffold", scaffoldTests, "XDS_SCAFFOLD_OUT_DEFAULT", scaffoldDefaultOut),
  render("Scaffold, themed", scaffoldTests, "XDS_SCAFFOLD_OUT_BRAND", scaffoldBrandOut),
  render("Library", libraryTests, "XDS_LIBRARY_OUT_DEFAULT", libraryDefaultOut),
  render("Library, themed", libraryTests, "XDS_LIBRARY_OUT_BRAND", libraryBrandOut),
]);

const scaffoldPictures = new Map<Theme, Map<string, Buffer>>([
  ["default", await pictures(scaffoldDefaultOut)],
  ["brand", await pictures(scaffoldBrandOut)],
]);

const drawn = new Map<Theme, Map<string, Buffer>>([
  ["default", await pictures(libraryDefaultOut)],
  ["brand", await pictures(libraryBrandOut)],
]);
for (const theme of THEMES) {
  await compare(
    `${theme} theme`,
    scaffoldPictures.get(theme) ?? new Map<string, Buffer>(),
    drawn.get(theme) ?? new Map<string, Buffer>(),
  );
}
checkThemed(drawn);

if (differences > 0) {
  console.error(`The library differs from the scaffold; both sides are in ${out}`);
  process.exit(1);
}
console.log("The Swift library draws the design preview as the scaffolded project does.");
