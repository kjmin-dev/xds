// Picks an available iOS Simulator UDID deterministically, and runs xcodebuild test/build/render.
import { execFileSync, spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

type SimDevice = {
  udid: string;
  name: string;
  state: string;
  isAvailable: boolean;
};

/** Host architecture for simulator builds so Xcode compiles one slice instead of fat arm64+x86_64. */
export function hostSimulatorArch(): string {
  return process.arch === "arm64" ? "arm64" : "x86_64";
}

/** Explicit simulator destination including arch to avoid ambiguous-destination warnings. */
export function simulatorDestination(udid: string): string {
  return `platform=iOS Simulator,id=${udid},arch=${hostSimulatorArch()}`;
}

/** Returns the UDID of a booted iPhone simulator, or the first available iPhone simulator. */
export function pickSimulator(): string {
  const raw = execFileSync("xcrun", ["simctl", "list", "devices", "available", "--json"], {
    encoding: "utf8",
  });
  const parsed = JSON.parse(raw) as { devices: Record<string, SimDevice[]> };
  const iosDevices = Object.entries(parsed.devices)
    .filter(([runtime]) => runtime.includes("SimRuntime.iOS"))
    .sort(([a], [b]) => b.localeCompare(a))
    .flatMap(([, list]) => list)
    .filter((device) => device.isAvailable && device.name.startsWith("iPhone"));

  const booted = iosDevices.find((device) => device.state === "Booted");
  const chosen = booted ?? iosDevices[0];
  if (!chosen) {
    throw new Error("No available iPhone simulator found. Install an iOS runtime in Xcode.");
  }
  return chosen.udid;
}

function runXcodebuild(args: string[], cwd: string, env?: NodeJS.ProcessEnv) {
  const result = spawnSync("xcodebuild", args, {
    cwd,
    env: { ...process.env, ...env },
    stdio: "inherit",
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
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

  const hostArch = hostSimulatorArch();

  if (mode === "udid") {
    console.log(pickSimulator());
  } else if (mode === "test") {
    const udid = pickSimulator();
    runXcodebuild(
      [
        "test",
        "-scheme",
        scheme,
        "-destination",
        simulatorDestination(udid),
        "-derivedDataPath",
        derived,
        "-only-testing:AcmeUITests",
        "-parallel-testing-enabled",
        "NO",
        "-enableCodeCoverage",
        "NO",
        "-quiet",
      ],
      uiDir,
    );
    rmSync(join(derived, "Logs"), { recursive: true, force: true });
  } else if (mode === "render") {
    const udid = pickSimulator();
    const out = process.env.XDS_PREVIEW_OUT ?? join(swiftDir, "build/preview");
    rmSync(out, { recursive: true, force: true });
    runXcodebuild(
      [
        "test",
        "-scheme",
        scheme,
        "-destination",
        simulatorDestination(udid),
        "-derivedDataPath",
        derived,
        "-only-testing:AcmeUIRenderTests",
        "-parallel-testing-enabled",
        "NO",
        "-enableCodeCoverage",
        "NO",
        "-quiet",
      ],
      uiDir,
      {
        TEST_RUNNER_XDS_PREVIEW_OUT: out,
        ...(process.env.XDS_PREVIEW_QUICK
          ? { TEST_RUNNER_XDS_PREVIEW_QUICK: process.env.XDS_PREVIEW_QUICK }
          : {}),
      },
    );
    rmSync(join(derived, "Logs"), { recursive: true, force: true });
  } else if (mode === "build") {
    runXcodebuild(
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
        "ENABLE_TESTABILITY=YES",
        `ARCHS=${hostArch}`,
        "ONLY_ACTIVE_ARCH=YES",
        "-quiet",
      ],
      appDir,
    );
  } else if (mode === "check") {
    // Run unit/contract tests and preview rendering first in one XCTest session, then build the
    // sample app against the exact same simulator destination, testability setting, and
    // DerivedData directory so AcmeUI and AcmeUIPreview compile once instead of twice.
    const udid = pickSimulator();
    const destination = simulatorDestination(udid);
    const out = process.env.XDS_PREVIEW_OUT ?? join(swiftDir, "build/preview");
    rmSync(out, { recursive: true, force: true });
    runXcodebuild(
      [
        "test",
        "-scheme",
        scheme,
        "-destination",
        destination,
        "-derivedDataPath",
        derived,
        "-only-testing:AcmeUITests",
        "-only-testing:AcmeUIRenderTests",
        "-parallel-testing-enabled",
        "NO",
        "-enableCodeCoverage",
        "NO",
        "-quiet",
      ],
      uiDir,
      {
        TEST_RUNNER_XDS_PREVIEW_OUT: out,
        ...(process.env.XDS_PREVIEW_QUICK
          ? { TEST_RUNNER_XDS_PREVIEW_QUICK: process.env.XDS_PREVIEW_QUICK }
          : {}),
      },
    );
    runXcodebuild(
      [
        "build",
        "-project",
        appProject,
        "-scheme",
        appScheme,
        "-destination",
        destination,
        "-derivedDataPath",
        derived,
        "CODE_SIGNING_ALLOWED=NO",
        "ENABLE_TESTABILITY=YES",
        `ARCHS=${hostArch}`,
        "ONLY_ACTIVE_ARCH=YES",
        "-quiet",
      ],
      appDir,
    );
    // Drop multi-megabyte XCTest .xcresult bundles so CI DerivedData caches stay compact.
    rmSync(join(derived, "Logs"), { recursive: true, force: true });
  } else if (mode === "ios") {
    const udid = pickSimulator();
    execFileSync("xcrun", ["simctl", "boot", udid], { stdio: "ignore" });
    execFileSync("open", ["-a", "Simulator"], { stdio: "ignore" });
    runXcodebuild(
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
      ],
      appDir,
    );
    const appBundle = join(derived, "Build/Products/Debug-iphonesimulator/Acme.app");
    execFileSync("xcrun", ["simctl", "install", udid, appBundle], { stdio: "inherit" });
    execFileSync("xcrun", ["simctl", "launch", udid, "com.example.acme"], { stdio: "inherit" });
  } else {
    throw new Error(`Unknown swift script mode: ${mode}`);
  }
}
