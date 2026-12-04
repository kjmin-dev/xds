// The SwiftUI/UIKit library's external consumer check: what must pass before the Swift package
// joins a release (docs/library.md).
//
//   node swift-pm/consumer.ts [--skip-build] [--full] [--xds <binary>]
//
// It builds the Swift package with build.ts, then consumes it from a new Swift package outside
// this repository that depends only on `XdsUI` and `XdsUIPreview` via local package path.
// Both the consumer and a freshly scaffolded `xds create --name xds --targets ios-swiftui`
// project render the design preview, overlays, contrasts, and glass tiers in the iOS Simulator,
// once with the default theme and once with the custom theme (`npm/web/consumer/brand.json`,
// exported via `xds export-theme --format swift` for the consumer and compiled via `emitSwift` for
// the scaffold), and every picture is compared pixel by pixel. Finally, the consumer package's
// library target builds for the generic iOS Simulator platform.

import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { run, xdsBinary } from "../maven/build.ts";
import { decodePng, differingPixels } from "../maven/png.ts";
import { hostSimulatorArch, pickSimulator, simulatorDestination } from "../swift/scripts/run.ts";
import { emitSwiftTheme } from "../tools/design-build/src/emit.ts";
import { loadIcons } from "../tools/design-build/src/icons.ts";
import { readContract, themeModel } from "../tools/design-build/src/theme-contract.ts";
import { PACKAGE_DIR, buildPackage, scaffold } from "./build.ts";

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
const RENDERER = "swift/ui/Tests/XdsUIRenderTests/RenderPreviewTests.swift";

function rewrite(file: string, text: string, from: string, to: string): string {
  if (text.split(from).length !== 2) {
    throw new Error(`${file} no longer holds ${JSON.stringify(from)} once: update consumer.ts`);
  }
  return text.replace(from, to);
}

function dualThemeRenderer(renderer: string): string {
  return rewrite(
    RENDERER,
    renderer,
    `    func testRenderDesignPreview() throws {
        let out = outputDirectory()
        let quick = ProcessInfo.processInfo.environment["XDS_PREVIEW_QUICK"] == "1"
        try renderAll(to: out, theme: nil, quick: quick)
    }`,
    `    func testRenderDesignPreview() throws {
        let env = ProcessInfo.processInfo.environment
        let quick = env["XDS_PREVIEW_QUICK"] == "1"
        if let defaultOut = env["XDS_PREVIEW_OUT_DEFAULT"], !defaultOut.isEmpty {
            try renderAll(
                to: URL(fileURLWithPath: defaultOut, isDirectory: true),
                theme: nil,
                quick: quick
            )
        }
        if let brandOut = env["XDS_PREVIEW_OUT_BRAND"], !brandOut.isEmpty {
            try renderAll(
                to: URL(fileURLWithPath: brandOut, isDirectory: true),
                theme: brandTheme,
                quick: quick
            )
        }
    }`,
  );
}

/** Creates an external Swift package consuming `XdsUI`, `XdsThemes`, and `XdsUIPreview`. */
async function createConsumerPackage(xds: string, reference: string, library: string) {
  const dir = join(work, "consumer");
  await rm(dir, { recursive: true, force: true });
  await mkdir(join(dir, "Sources/XdsConsumer"), { recursive: true });
  await mkdir(join(dir, "Tests/XdsConsumerRenderTests"), { recursive: true });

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
        .package(path: ${JSON.stringify(library)}),
    ],
    targets: [
        .target(
            name: "XdsConsumer",
            dependencies: [
                .product(name: "XdsUI", package: "${PACKAGE_DIR}"),
                .product(name: "XdsThemes", package: "${PACKAGE_DIR}"),
                .product(name: "XdsUIPreview", package: "${PACKAGE_DIR}"),
            ]
        ),
        .testTarget(
            name: "XdsConsumerRenderTests",
            dependencies: [
                "XdsConsumer",
                .product(name: "XdsUI", package: "${PACKAGE_DIR}"),
                .product(name: "XdsUIPreview", package: "${PACKAGE_DIR}"),
            ]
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
            DesignPreview()
        }
    }
}
`,
  );

  const renderer = await readFile(join(reference, RENDERER), "utf8");
  // Render both default and brand themes in a single xcodebuild test session so the consumer
  // compiles once and pays XCTest simulator startup once.
  const consumerRenderer = dualThemeRenderer(renderer).replace(
    "import XdsUI\n",
    "import XdsConsumer\nimport XdsUI\n",
  );

  await writeFile(
    join(dir, "Tests/XdsConsumerRenderTests/RenderPreviewTests.swift"),
    consumerRenderer,
  );
  return dir;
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

function runRenderTest(
  packageDir: string,
  scheme: string,
  testTarget: string,
  udid: string,
  derivedDataPath: string,
  extraEnv: NodeJS.ProcessEnv = {},
) {
  run(
    "xcodebuild",
    [
      "test",
      "-scheme",
      scheme,
      "-destination",
      simulatorDestination(udid),
      "-derivedDataPath",
      derivedDataPath,
      `-only-testing:${testTarget}`,
      "-parallel-testing-enabled",
      "NO",
      "-enableCodeCoverage",
      "NO",
      "-quiet",
    ],
    packageDir,
    extraEnv,
  );
}

// ----------------------------------------------------------------------------- the run

const udid = pickSimulator();
const hostArch = hostSimulatorArch();

const xds = xdsBinary(options.xds);
const library = options["skip-build"] ? join(dist, PACKAGE_DIR) : await buildPackage(dist, xds);
await rm(work, { recursive: true, force: true });
await rm(out, { recursive: true, force: true });
await mkdir(work, { recursive: true });

const reference = join(work, "scaffold");
await scaffold(xds, reference);

const brandModel = await themeModel(
  reference,
  JSON.parse(await readFile(themeFile, "utf8")),
  await readContract(reference),
);
brandModel.icons = await loadIcons(join(reference, "design/icons"));

const consumer = await createConsumerPackage(xds, reference, library);
// Inject the compiled brand theme into the scaffold's render test target and run both themes in
// one XCTest session instead of rewriting Tokens.swift and recompiling all of XdsUI twice.
await writeFile(
  join(reference, "swift/ui/Tests/XdsUIRenderTests/ScaffoldBrandTheme.swift"),
  emitSwiftTheme(brandModel, { name: "brand", source: "brand.json", tokensModule: "XdsUI" }),
);
await writeFile(
  join(reference, RENDERER),
  dualThemeRenderer(await readFile(join(reference, RENDERER), "utf8")),
);

const derivedRoot = process.env.XDS_SWIFT_CONSUMER_DERIVED ?? work;
const scaffoldDerived = join(derivedRoot, "derived-scaffold");
const consumerDerived = join(derivedRoot, "derived-consumer");

const scaffoldDefaultOut = join(work, "scaffold-default");
const scaffoldBrandOut = join(work, "scaffold-brand");
const libraryDefaultOut = join(work, "library-default");
const libraryBrandOut = join(work, "library-brand");
for (const dir of [scaffoldDefaultOut, scaffoldBrandOut, libraryDefaultOut, libraryBrandOut]) {
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
}
const quickEnv: NodeJS.ProcessEnv = smoke ? { TEST_RUNNER_XDS_PREVIEW_QUICK: "1" } : {};

runRenderTest(
  join(reference, "swift/ui"),
  "XdsUI-Package",
  "XdsUIRenderTests",
  udid,
  scaffoldDerived,
  {
    TEST_RUNNER_XDS_PREVIEW_OUT_DEFAULT: scaffoldDefaultOut,
    TEST_RUNNER_XDS_PREVIEW_OUT_BRAND: scaffoldBrandOut,
    ...quickEnv,
  },
);

runRenderTest(consumer, "XdsConsumer", "XdsConsumerRenderTests", udid, consumerDerived, {
  TEST_RUNNER_XDS_PREVIEW_OUT_DEFAULT: libraryDefaultOut,
  TEST_RUNNER_XDS_PREVIEW_OUT_BRAND: libraryBrandOut,
  ...quickEnv,
});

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

// Compile the consumer library target against the generic iOS Simulator SDK, reusing the
// already-compiled modules in consumerDerived for the host simulator architecture.
run(
  "xcodebuild",
  [
    "build",
    "-scheme",
    "XdsConsumer",
    "-destination",
    "generic/platform=iOS Simulator",
    "-derivedDataPath",
    consumerDerived,
    `ARCHS=${hostArch}`,
    "ONLY_ACTIVE_ARCH=YES",
    "-quiet",
  ],
  consumer,
);
console.log("The external consumer builds for the iOS Simulator with XdsUI.");
await rm(join(scaffoldDerived, "Logs"), { recursive: true, force: true });
await rm(join(consumerDerived, "Logs"), { recursive: true, force: true });

if (differences > 0) {
  console.error(`The library differs from the scaffold; both sides are in ${out}`);
  process.exit(1);
}
console.log("The Swift library draws the design preview as the scaffolded project does.");
