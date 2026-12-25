// Builds the Swift package's tests with xcodebuild and runs them on a simulator that is not booted.
//
// The first boot of a simulator migrates its data and starts a whole system, which takes two to
// five minutes on a CI runner, whose image has every device erased. The tests need next to none of
// it: no app is around them, so `simctl spawn --standalone` gives them the same UIKit and SwiftUI,
// those of the simulator's runtime, within a second. The few that ask a service of the device
// something are in `NEEDS_DEVICE`.
import { execFile, execFileSync, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

type SimDevice = {
  udid: string;
  name: string;
  state: string;
  isAvailable: boolean;
};

/**
 * Build settings for non-interactive CI/test compilation: skip Xcode's IDE SourceKit index store
 * and dSYM extraction while keeping default `singlefile` parallel compilation so 3-vCPU / 7 GB
 * macOS CI runners compile across all cores with low peak RAM and incremental DerivedData hits.
 * Files are compared by content, since a checkout gives all of them a new time: without that, the
 * DerivedData of an earlier run saves the compilation of nothing.
 */
export const FAST_SWIFTC_BUILD_SETTINGS = [
  "COMPILER_INDEX_STORE_ENABLE=NO",
  "DEBUG_INFORMATION_FORMAT=dwarf",
  "OTHER_SWIFT_FLAGS=$(inherited) -enable-incremental-file-hashing",
] as const;

/** Host architecture for simulator builds so Xcode compiles one slice instead of fat arm64+x86_64. */
export function hostSimulatorArch(): string {
  return process.arch === "arm64" ? "arm64" : "x86_64";
}

/** Where xcodebuild puts what it builds for the simulator. */
export function simulatorProducts(derived: string): string {
  return join(derived, "Build/Products/Debug-iphonesimulator");
}

/** Returns the UDID of a booted iPhone simulator, or the first available iPhone simulator. */
export async function pickSimulator(): Promise<string> {
  const { stdout } = await execFileAsync("xcrun", [
    "simctl",
    "list",
    "devices",
    "available",
    "--json",
  ]);
  const parsed = JSON.parse(stdout) as { devices: Record<string, SimDevice[]> };
  const iosDevices = Object.entries(parsed.devices)
    .filter(([runtime]) => runtime.includes("SimRuntime.iOS"))
    .sort(([a], [b]) => b.localeCompare(a, "en", { numeric: true }))
    .flatMap(([, list]) => list)
    .filter((device) => device.isAvailable && device.name.startsWith("iPhone"));

  const booted = iosDevices.find((device) => device.state === "Booted");
  const chosen = booted ?? iosDevices[0];
  if (!chosen) {
    throw new Error("No available iPhone simulator found. Install an iOS runtime in Xcode.");
  }
  return chosen.udid;
}

async function runXcodebuild(args: string[], cwd: string) {
  const child = spawn("xcodebuild", args, { cwd, stdio: "inherit" });
  const status = await new Promise<number>((done, failed) => {
    child.on("error", failed);
    child.on("close", (code) => done(code ?? 1));
  });
  if (status !== 0) process.exit(status);
}

/** Builds a package's scheme, its tests included, for the simulator of this Mac's architecture. */
export async function buildForSimulator(
  scheme: string,
  cwd: string,
  derived: string,
  settings: string[] = [],
) {
  await runXcodebuild(
    [
      "build-for-testing",
      "-scheme",
      scheme,
      // No device: xcodebuild then does not wait for the simulator's service to describe one.
      "-destination",
      "generic/platform=iOS Simulator",
      "-derivedDataPath",
      derived,
      `ARCHS=${hostSimulatorArch()}`,
      "ONLY_ACTIVE_ARCH=YES",
      "-enableCodeCoverage",
      "NO",
      ...settings,
      ...FAST_SWIFTC_BUILD_SETTINGS,
      "-quiet",
    ],
    cwd,
  );
  rmSync(join(derived, "Logs"), { recursive: true, force: true });
}

export type TestRun = {
  /** What the summary calls it. */
  name: string;
  bundle: string;
  /** The tests of the bundle to run, as `Class` or `Class/test`. All of them without it. */
  only?: string[];
  /** Classes that other runs have. What is left may be nothing. */
  except?: string[];
  env?: NodeJS.ProcessEnv;
};

/**
 * The tests that need a device's services, with the component each is about: the table of file
 * types, which a device makes on its first boot, and the beat of its screen.
 */
const NEEDS_DEVICE = {
  "ComponentTests/testFileTypesAreInferredFromExtensions": "FileUpload",
  "LayoutComponentsTests/testCardFollowsItsTargetAsThePageScrolls": "Tour",
};

/**
 * How many processes share the unit tests. They wait for a view to settle nine tenths of their
 * time, so more of them than there are cores still finish sooner.
 */
const PROCESSES = 6;

let platformPath: Promise<string> | undefined;

/**
 * Runs the tests of a bundle in a process of its own, on a device that is not booted unless
 * `booted` says so, and fails when one of them does or when none ran.
 */
export async function runTests(udid: string, run: TestRun, booted = false) {
  platformPath ??= execFileAsync("xcrun", [
    "--sdk",
    "iphonesimulator",
    "--show-sdk-platform-path",
  ]).then(({ stdout }) => join(stdout.trim(), "Developer"));
  const developer = await platformPath;
  const filter = run.only ?? run.except;
  const env: NodeJS.ProcessEnv = {
    ...run.env,
    DYLD_FRAMEWORK_PATH: join(developer, "Library/Frameworks"),
    DYLD_LIBRARY_PATH: join(developer, "usr/lib"),
  };
  const started = performance.now();
  const child = spawn(
    "xcrun",
    [
      "simctl",
      "spawn",
      ...(booted ? [] : ["--standalone"]),
      udid,
      join(developer, "Library/Xcode/Agents/xctest"),
      ...(filter ? ["-XCTest", filter.join(",")] : []),
      ...(run.except ? ["-XCTestInvertScope", "YES"] : []),
      run.bundle,
    ],
    {
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.env,
        ...Object.fromEntries(
          Object.entries(env).map(([name, value]) => [`SIMCTL_CHILD_${name}`, value]),
        ),
      },
    },
  );
  let output = "";
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding("utf8");
    stream.on("data", (text: string) => (output += text));
  }
  const status = await new Promise<number | null>((done, failed) => {
    child.on("error", failed);
    child.on("close", done);
  });
  const count = [...output.matchAll(/^Test Case '.*' passed/gm)].length;
  // XCTest takes a name that no test has for a selection of none, and that for a success.
  const missing = (run.only ?? []).filter((name) => {
    const [suite = "", test] = name.split("/");
    return !new RegExp(`^Test Case '-\\[\\w+\\.${suite} ${test ?? "\\w+"}\\]' passed`, "m").test(
      output,
    );
  });
  if (status !== 0 || (count === 0 && !run.except) || missing.length > 0) {
    console.error(output);
    const lost = missing.length > 0 ? `. Not among them: ${missing.join(", ")}` : "";
    throw new Error(`${run.name}: ${count} tests passed, and xctest ended with ${status}${lost}`);
  }
  if (count === 0) return;
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  console.log(`${run.name}: ${count} ${count === 1 ? "test" : "tests"} passed in ${seconds} s`);
}

/** The tests of a bundle, as `Class/test`: the Objective-C methods that XCTest finds them by. */
async function testsIn(bundle: string): Promise<string[]> {
  const binary = join(bundle, basename(bundle, ".xctest"));
  const nm = await execFileAsync("xcrun", ["nm", "-U", "-j", binary], { maxBuffer: 2 ** 28 });
  const methods = nm.stdout.split("\n").filter((name) => /test.*To$/.test(name));
  const names = await execFileAsync("xcrun", [
    "swift-demangle",
    "--compact",
    "--simplified",
    ...methods,
  ]);
  return [...names.stdout.matchAll(/^@objc (\w+)\.(test\w+)\(\)(?: async)?(?: throws)?$/gm)]
    .map(([, suite, test]) => `${suite}/${test}`)
    .sort();
}

/** Waits for all of them, so that a failure of one does not hide that of another. */
export async function all(work: Promise<unknown>[]) {
  const failed = (await Promise.allSettled(work)).filter((result) => result.status === "rejected");
  if (failed.length === 0) return;
  for (const { reason } of failed) {
    console.error(reason instanceof Error ? reason.message : reason);
  }
  process.exit(1);
}

/**
 * Runs tests on a booted device. `simctl boot` returns once the device can start a process, and
 * nothing here waits for the rest of the boot, the migration of its data and the home screen,
 * which the shutdown cuts short.
 */
async function runOnDevice(udid: string, run: TestRun) {
  const { stdout } = await execFileAsync("xcrun", ["simctl", "list", "devices", "booted"]);
  const ours = !stdout.includes(udid);
  if (ours) await execFileAsync("xcrun", ["simctl", "boot", udid]);
  try {
    await runTests(udid, run, true);
  } finally {
    if (ours) await execFileAsync("xcrun", ["simctl", "shutdown", udid]);
  }
}

/**
 * The content of files, since a checkout gives every one a new time, and the version of Xcode,
 * whose modules no other one reads and which brings the simulator's runtime.
 */
function digestOf(uiDir: string, files: string[]): string {
  const digest = createHash("sha256");
  digest.update(execFileSync("xcodebuild", ["-version"]));
  for (const file of files) {
    digest
      .update(`${file}\0`)
      .update(readFileSync(join(uiDir, file)))
      .update("\0");
  }
  return digest.digest("hex");
}

/** What the tests that need a device depend on: their components, and the files they are in. */
function deviceTestsDigest(uiDir: string): string {
  const files = Object.entries(NEEDS_DEVICE).flatMap(([test, component]) => [
    `Sources/AcmeUI/Components/${component}.swift`,
    `Tests/AcmeUITests/${test.split("/")[0]}.swift`,
  ]);
  return digestOf(uiDir, [...files, "Tests/AcmeUITests/HostedView.swift"]);
}

/** What the library's objects are made of. */
function libraryDigest(uiDir: string): string {
  const sources = readdirSync(join(uiDir, "Sources"), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(uiDir, join(entry.parentPath, entry.name)))
    .sort();
  return digestOf(uiDir, ["Package.swift", ...sources]);
}

const digestFile = (derived: string) => join(derived, "library-sources.sha256");

/** Builds the library, its preview and its tests, and records what they were built from. */
async function buildLibrary(uiDir: string, derived: string, scheme: string) {
  rmSync(digestFile(derived), { force: true });
  const digest = libraryDigest(uiDir);
  await buildForSimulator(scheme, uiDir, derived);
  writeFileSync(digestFile(derived), digest);
}

/** The products of the library, built from the sources as they are now: those there, or new ones. */
export async function libraryProducts(uiDir: string, derived: string, scheme: string) {
  const products = simulatorProducts(derived);
  const built =
    existsSync(join(products, "AcmeUI.o")) &&
    existsSync(join(products, "AcmeUIPreview.o")) &&
    existsSync(digestFile(derived)) &&
    readFileSync(digestFile(derived), "utf8") === libraryDigest(uiDir);
  if (!built) await buildLibrary(uiDir, derived, scheme);
  return products;
}

/**
 * Verifies the sample app's plists and compiles + links `swift/app/Sources/*.swift` directly
 * against the `AcmeUI` and `AcmeUIPreview` modules and object files already built in `products`,
 * avoiding a second `xcodebuild` recompilation of the entire UI package.
 */
async function checkSampleApp(appDir: string, appProject: string, products: string) {
  const plists = ["Info.plist", join(appProject, "project.pbxproj")];
  await execFileAsync("plutil", ["-lint", "-s", ...plists], { cwd: appDir });

  const sources = join(appDir, "Sources");
  const swiftSources = readdirSync(sources)
    .filter((name) => name.endsWith(".swift"))
    .sort()
    .map((name) => join(sources, name));
  const outBinary = join(tmpdir(), `acme-app-check-${process.pid}`);
  try {
    await execFileAsync(
      "xcrun",
      [
        "--sdk",
        "iphonesimulator",
        "swiftc",
        "-swift-version",
        "6",
        "-target",
        `${hostSimulatorArch()}-apple-ios17.0-simulator`,
        "-I",
        products,
        "-parse-as-library",
        ...swiftSources,
        join(products, "AcmeUI.o"),
        join(products, "AcmeUIPreview.o"),
        "-o",
        outBinary,
      ],
      { cwd: appDir },
    );
  } finally {
    rmSync(outBinary, { force: true });
  }
  console.log("Sample app: compiled and linked");
}

if (import.meta.main) {
  const mode = process.argv[2] ?? "test";
  const swiftDir = resolve(dirname(import.meta.filename), "..");
  const uiDir = join(swiftDir, "ui");
  const appDir = join(swiftDir, "app");
  const scheme = process.env.XDS_SWIFT_SCHEME ?? "AcmeUI-Package";
  const appProject = process.env.XDS_SWIFT_APP_PROJECT ?? "AcmeApp.xcodeproj";
  const appScheme = process.env.XDS_SWIFT_APP_SCHEME ?? "AcmeApp";
  const derived = process.env.XDS_SWIFT_DERIVED_DATA ?? join(swiftDir, "build/DerivedData");
  const products = simulatorProducts(derived);
  const deviceTestsPassed = join(derived, "device-tests.sha256");

  /** Finds a device while the library, its preview and its tests are built. */
  const build = async () => {
    const [udid] = await Promise.all([pickSimulator(), buildLibrary(uiDir, derived, scheme)]);
    return udid;
  };
  const unitTests = join(products, "AcmeUITests.xctest");
  const runUnitTests = async (udid: string) => {
    const tests = (await testsIn(unitTests)).filter((test) => !(test in NEEDS_DEVICE));
    const shares = Array.from({ length: PROCESSES }, (_, share) => ({
      name: `Unit tests, ${share + 1} of ${PROCESSES}`,
      bundle: unitTests,
      only: tests.filter((_test, index) => index % PROCESSES === share),
    }));
    // The tests of Swift Testing, and any of XCTest that were not found above.
    const suites = new Set(tests.map((test) => test.split("/")[0] ?? test));
    const others = { name: "Other unit tests", bundle: unitTests, except: [...suites] };
    await all([...shares, others].map((run) => runTests(udid, run)));
  };
  const runDeviceTests = async (udid: string) => {
    const only = Object.keys(NEEDS_DEVICE);
    await runOnDevice(udid, { name: "Unit tests on a device", bundle: unitTests, only });
    writeFileSync(deviceTestsPassed, deviceTestsDigest(uiDir));
  };
  /** A first boot takes longer than all the rest, so CI does it for a change that calls for it. */
  const runDeviceTestsOnceForEachChange = async (udid: string) => {
    const passed = existsSync(deviceTestsPassed) && readFileSync(deviceTestsPassed, "utf8");
    if (passed !== deviceTestsDigest(uiDir)) return runDeviceTests(udid);
    console.log("Unit tests on a device: passed before, with the components as they are now");
  };
  const render = (udid: string) => {
    const out = process.env.XDS_PREVIEW_OUT ?? join(swiftDir, "build/preview");
    rmSync(out, { recursive: true, force: true });
    return runTests(udid, {
      name: "Design preview",
      bundle: join(products, "AcmeUIRenderTests.xctest"),
      env: { XDS_PREVIEW_OUT: out, XDS_PREVIEW_QUICK: process.env.XDS_PREVIEW_QUICK ?? "" },
    });
  };

  if (mode === "udid") {
    console.log(await pickSimulator());
  } else if (mode === "test") {
    const udid = await build();
    await runUnitTests(udid);
    await all([runDeviceTests(udid)]);
  } else if (mode === "render") {
    const udid = await build();
    await all([render(udid)]);
  } else if (mode === "check") {
    const udid = await build();
    await all([runUnitTests(udid), render(udid)]);
    // Some unit tests measure time, so what takes all the cores there are comes after them, and one
    // after the other: beside a device's first boot, this compilation took two minutes in CI.
    await all([checkSampleApp(appDir, appProject, products)]);
    await all([runDeviceTestsOnceForEachChange(udid)]);
  } else if (mode === "build") {
    await runXcodebuild(
      [
        "build",
        "-project",
        appProject,
        "-scheme",
        appScheme,
        "-destination",
        "generic/platform=iOS Simulator",
        "-derivedDataPath",
        derived,
        "CODE_SIGNING_ALLOWED=NO",
        `ARCHS=${hostSimulatorArch()}`,
        "ONLY_ACTIVE_ARCH=YES",
        ...FAST_SWIFTC_BUILD_SETTINGS,
        "-quiet",
      ],
      appDir,
    );
  } else if (mode === "ios") {
    const udid = await pickSimulator();
    spawnSync("xcrun", ["simctl", "boot", udid], { stdio: "ignore" });
    execFileSync("open", ["-a", "Simulator"], { stdio: "ignore" });
    await runXcodebuild(
      [
        "build",
        "-project",
        appProject,
        "-scheme",
        appScheme,
        "-destination",
        `platform=iOS Simulator,id=${udid}`,
        "-derivedDataPath",
        derived,
        "CODE_SIGNING_ALLOWED=NO",
        ...FAST_SWIFTC_BUILD_SETTINGS,
      ],
      appDir,
    );
    const appBundle = join(products, "Acme.app");
    execFileSync("xcrun", ["simctl", "install", udid, appBundle], { stdio: "inherit" });
    execFileSync("xcrun", ["simctl", "launch", udid, "com.example.acme"], { stdio: "inherit" });
  } else {
    throw new Error(`Unknown swift script mode: ${mode}`);
  }
}
