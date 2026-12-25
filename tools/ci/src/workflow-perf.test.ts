import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = join(import.meta.dirname, "../../..");

/** Splits a workflow's `jobs:` section into `[jobId, body]` blocks. */
function parseWorkflowJobs(yaml: string): Map<string, string> {
  const jobsStart = yaml.search(/^jobs:\n/m);
  assert.notEqual(jobsStart, -1, "workflow must define a top-level jobs: section");
  const body = yaml.slice(jobsStart + "jobs:\n".length);
  const jobs = new Map<string, string>();
  const matches = [...body.matchAll(/^ {2}([a-z0-9-]+):\n/gm)];
  for (const [index, match] of matches.entries()) {
    const id = match[1];
    const start = match.index;
    const end = matches[index + 1]?.index ?? body.length;
    if (id !== undefined && start !== undefined) {
      jobs.set(id, body.slice(start, end));
    }
  }
  return jobs;
}

const ciYaml = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8");
const ciJobs = parseWorkflowJobs(ciYaml);
const releaseYaml = readFileSync(join(root, ".github/workflows/release.yml"), "utf8");
const releaseJobs = parseWorkflowJobs(releaseYaml);

test("ci.yml caps macOS jobs and keeps library-swift gated off routine PRs and main", () => {
  const macosJobs = [...ciJobs.entries()]
    .filter(([, block]) => /^\s+runs-on:\s*macos-/m.test(block))
    .map(([id]) => id)
    .sort();
  assert.deepEqual(
    macosJobs,
    ["desktop", "library-swift", "swift"],
    "keep only desktop, swift, and gated library-swift on macOS",
  );
  const librarySwift = ciJobs.get("library-swift") ?? "";
  assert.ok(
    librarySwift.includes("contains(fromJSON(needs.plan.outputs.jobs), 'library-swift')"),
    "library-swift must run only when explicitly planned so routine PRs and main use at most two macOS VMs",
  );
});

test("ci.yml isolates GPUI Rust builds and parallel Swift Simulator jobs onto separate macOS VMs", () => {
  const desktop = ciJobs.get("desktop") ?? "";
  const swift = ciJobs.get("swift") ?? "";
  assert.ok(
    !desktop.includes("check:swift") &&
      !desktop.includes("check:library-swift") &&
      !desktop.includes("simctl"),
    "desktop VM must not boot iOS Simulator or run Swift checks (causes 7 GB RAM swap thrashing)",
  );
  assert.ok(
    !swift.includes("check:desktop") &&
      !swift.includes("check:library-gpui") &&
      !swift.includes("check:library-swift"),
    "swift VM must not compile GPUI or stack a second iOS Simulator cold boot from check:library-swift",
  );
});

test("every job in ci.yml and release.yml declares a bounded timeout-minutes", () => {
  for (const [id, block] of ciJobs) {
    const match = block.match(/^\s+timeout-minutes:\s*(\d+)\s*$/m);
    assert.ok(match, `ci.yml job "${id}" must set timeout-minutes`);
    const minutes = Number(match[1]);
    assert.ok(
      minutes >= 1 && minutes <= 15,
      `ci.yml job "${id}" timeout-minutes (${minutes}) must be between 1 and 15`,
    );
  }
  for (const [id, block] of releaseJobs) {
    const match = block.match(/^\s+timeout-minutes:\s*(\d+)\s*$/m);
    assert.ok(match, `release.yml job "${id}" must set timeout-minutes`);
    const minutes = Number(match[1]);
    const maximum = 30;
    assert.ok(
      minutes >= 1 && minutes <= maximum,
      `release.yml job "${id}" timeout-minutes (${minutes}) must be between 1 and ${maximum}`,
    );
  }
});

test("Android builds share one reference and reserve concurrency only for live emulators", () => {
  const build = releaseJobs.get("react-native-android-build") ?? "";
  const compare = releaseJobs.get("react-native-android") ?? "";
  const oldest = releaseJobs.get("react-native-android-oldest") ?? "";
  assert.match(build, /role: \[reference, expo, expo-ejected\]/);
  assert.ok(!build.includes("max-parallel"), "APK compilation must not wait for an emulator slot");
  assert.ok(!build.includes("system-images;") && !build.includes("Let the emulator use KVM"));
  assert.match(build, /retention-days:\s*7\b/);
  assert.ok(
    build.includes('--android-build "$ROLE" --android-artifacts "$RUNNER_TEMP/rn-android"'),
  );
  assert.match(compare, /needs: \[react-native-android-build, react-native-android-oldest\]/);
  assert.match(oldest, /needs: react-native\n/);
  assert.ok(oldest.includes("--app oldest"));
  assert.match(compare, /max-parallel:\s*2\b/);
  assert.match(compare, /app: \[expo, expo-ejected\]/);
  assert.ok(compare.includes("react-native-android-reference"));
  assert.ok(compare.includes('android-compare.ts --artifacts android --app "$APP"'));
  assert.ok(
    !compare.includes("pnpm install") && !compare.includes("gradle"),
    "renderers consume verified APKs without rebuilding them",
  );
  const needs = (releaseJobs.get("react-native-publish") ?? "").match(
    /^\s+needs:\s*\[([^\]]+)\]/m,
  )?.[1];
  assert.deepEqual(
    needs
      ?.split(",")
      .map((job) => job.trim())
      .filter(Boolean),
    [
      "react-native",
      "react-native-android-build",
      "react-native-android-oldest",
      "react-native-android",
    ],
    "publishing must wait for every build and comparison",
  );
});

test("ci.yml never saves caches on pull requests (prevents 10 GB cache eviction storms)", () => {
  const saveDirectives = ciYaml.match(/^\s+(?:cache_save|save-if):.+$/gm) ?? [];
  assert.ok(saveDirectives.length > 0, "expected cache_save / save-if directives in ci.yml");
  for (const line of saveDirectives) {
    assert.ok(
      line.includes("github.ref == 'refs/heads/main'") || line.trim().endsWith("false"),
      `ci.yml cache-save directive must be gated on main or false: ${line.trim()}`,
    );
  }

  // Every `uses: actions/cache/save` step must have a preceding `if:` gated on main.
  const lines = ciYaml.split("\n");
  for (const [index, line] of lines.entries()) {
    if (!line.includes("actions/cache/save@")) continue;
    const window = lines.slice(Math.max(0, index - 4), index + 1).join("\n");
    assert.ok(
      window.includes("github.ref == 'refs/heads/main'"),
      `actions/cache/save at ci.yml:${index + 1} must be gated on github.ref == 'refs/heads/main'`,
    );
  }
});

test("macOS GPUI jobs and crates-io/build.ts share the root target dir without busting rust-cache", () => {
  const desktop = ciJobs.get("desktop") ?? "";
  assert.ok(
    !desktop.includes("CARGO_TARGET_DIR:"),
    "desktop job must not override CARGO_TARGET_DIR at job level (Swatinem/rust-cache hashes CARGO_* env vars)",
  );
  assert.ok(
    desktop.includes('CARGO_PROFILE_DEV_DEBUG: "0"'),
    "desktop job must keep CARGO_PROFILE_DEV_DEBUG=0 to stay compact under cache limits",
  );
  const cratesBuild = readFileSync(join(root, "crates-io/build.ts"), "utf8");
  assert.ok(
    cratesBuild.includes('join(root, "target")') &&
      !cratesBuild.includes('join(root, "target/crates-io")'),
    "crates-io/build.ts must default CARGO_TARGET_DIR to the workspace target dir, never nested target/crates-io",
  );
});

test("Swift CI scripts avoid wholemodule RAM spikes and simctl bootstatus stalls", () => {
  const runTs = readFileSync(join(root, "swift/scripts/run.ts"), "utf8");
  const consumerTs = readFileSync(join(root, "swift-pm/consumer.ts"), "utf8");
  const swiftJob = ciJobs.get("swift") ?? "";

  assert.ok(
    runTs.includes("COMPILER_INDEX_STORE_ENABLE=NO") &&
      runTs.includes("DEBUG_INFORMATION_FORMAT=dwarf"),
    "swift/scripts/run.ts must disable SourceKit index store and dSYM extraction in CI builds",
  );
  assert.ok(
    !runTs.includes("SWIFT_COMPILATION_MODE=wholemodule") &&
      !consumerTs.includes("SWIFT_COMPILATION_MODE=wholemodule"),
    "avoid SWIFT_COMPILATION_MODE=wholemodule on 3-vCPU / 7 GB macOS CI VMs (causes single-core bottleneck and swap)",
  );
  assert.ok(
    !/["']bootstatus["']/.test(runTs) && !/["']bootstatus["']/.test(consumerTs),
    "avoid `simctl bootstatus -b` in CI scripts (blocks ~3 min on iOS 18 data migration before xcodebuild even starts)",
  );
  assert.ok(
    !/["']build-for-testing["']/.test(runTs) && !/["']build-for-testing["']/.test(consumerTs),
    "use single-invocation `xcodebuild test` instead of splitting `build-for-testing` + `test-without-building`",
  );
  assert.ok(
    !swiftJob.includes("run.ts boot") && !releaseYaml.includes("run.ts boot"),
    "never boot iOS Simulator before xcodebuild compilation (blocks CoreSimulatorService and starves compilation)",
  );
});

test("ci.yml does not repeat in one job what another does in the same run", () => {
  // Both NSH apps are made with crates/acme-ui-nsh, whose lint and tests take over three minutes.
  const nshTs = ciJobs.get("nsh-ts") ?? "";
  assert.match(
    nshTs,
    /if: contains\(fromJSON\(needs\.plan\.outputs\.jobs\), 'nsh'\)\n\s+run: mise run \/\/nsh-ts:typecheck\n/,
  );
  assert.match(
    nshTs,
    /run: mise run check:nsh-ts\n(?:\s+#.*\n)*\s+if: "!contains\(fromJSON\(needs\.plan\.outputs\.jobs\), 'nsh'\)"/,
  );

  // mise-action's cache follows the image and the tools it is asked for. library-flutter never
  // runs on main, so it has one only while both are those of a job that does.
  const read = (job: string, key: string) =>
    ciJobs.get(job)?.match(new RegExp(`^\\s+${key}:\\s*(.+)$`, "m"))?.[1];
  for (const key of ["runs-on", "install_args"]) {
    assert.ok(read("flutter", key), `the flutter job has no ${key}`);
    assert.equal(read("library-flutter", key), read("flutter", key), key);
  }
});

test("Cargo.toml optimizes the crates the CLI's combination tests spend their time in", () => {
  // Without it they take minutes, in the rust and cli jobs alike. Level 1 does not do: up to there
  // a crate reuses generic code that another compiled without optimizations.
  const cargo = readFileSync(join(root, "Cargo.toml"), "utf8");
  for (const crate of ["memchr", "miniz_oxide", "serde_json", "toml", "toml_parser", "winnow"]) {
    assert.ok(
      cargo.includes(`[profile.dev.package.${crate}]\nopt-level = 2\n`),
      `Cargo.toml must build ${crate} with opt-level = 2 in the dev profile`,
    );
  }
  assert.ok(
    !cargo.includes("[profile.dev.package.xds]"),
    "every job compiles xds itself, several times over: optimizing it costs more than its tests win",
  );
});
