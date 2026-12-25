import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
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

test("ci.yml asks for two macOS runners at most, each only when the plan has what runs on it", () => {
  // GitHub is short of them: each one asked for may cost ten minutes, or the whole run.
  const macosJobs = [...ciJobs.entries()]
    .filter(([, block]) => /^\s+runs-on:\s*macos-/m.test(block))
    .map(([id]) => id)
    .sort();
  assert.deepEqual(macosJobs, ["macos", "swift"], "check on Linux what does not need a Mac");
  const planned = { macos: ["cli-macos", "desktop-macos"], swift: ["swift", "library-swift"] };
  for (const [id, needs] of Object.entries(planned)) {
    // The job's own condition, before its steps, names every need that it serves and no other.
    const head = (ciJobs.get(id) ?? "").split(/^ {4}steps:/m)[0] ?? "";
    const named = [...head.matchAll(/needs\.plan\.outputs\.jobs\), '([a-z-]+)'/g)].map(
      ([, need]) => need,
    );
    assert.deepEqual(named, needs, id);
  }
});

test("the CI job passes only when every job the plan chose passed, wherever it runs", (t) => {
  if (spawnSync("jq", ["--version"]).status !== 0) return t.skip("jq is not installed");
  const filter = /--argjson web "\$WEB" '\n([\s\S]*?)\n\s+' > "\$RUNNER_TEMP\/unfinished"/.exec(
    ciJobs.get("ci") ?? "",
  )?.[1];
  assert.ok(filter, "the ci job no longer holds its jq filter where this test reads it");
  const unfinished = (results: Record<string, string>, planned: string[], web: string[] = []) => {
    const needs = { plan: "success", generated: "success", rust: "success", ...results };
    const json = Object.entries(needs).map(([id, result]) => [id, { result }]);
    const args = ["--argjson", "needs", JSON.stringify(Object.fromEntries(json))];
    args.push("--argjson", "planned", JSON.stringify(planned));
    args.push("--argjson", "web", JSON.stringify(web));
    return execFileSync("jq", ["-nr", ...args, filter], { encoding: "utf8" })
      .split("\n")
      .filter(Boolean);
  };
  const skipped = { desktop: "skipped", macos: "skipped", swift: "skipped", cli: "skipped" };
  assert.deepEqual(unfinished(skipped, ["rust"]), []);
  assert.deepEqual(unfinished({ ...skipped, cli: "success" }, ["rust", "cli"]), []);
  assert.deepEqual(unfinished({ ...skipped, swift: "success" }, ["library-swift"]), []);
  // A need that runs in the job of another is not passed over when that job was.
  for (const [need, job] of [
    ["desktop", "desktop"],
    ["library-gpui", "desktop"],
    ["cli-macos", "macos"],
    ["desktop-macos", "macos"],
    ["swift", "swift"],
    ["library-swift", "swift"],
    ["cli", "cli"],
  ] as const) {
    assert.deepEqual(unfinished(skipped, [need]), [`${job}: skipped`], need);
  }
  assert.deepEqual(unfinished({ "library-web": "skipped" }, [], ["react"]), [
    "library-web: skipped",
  ]);
  // What no runner took is cancelled, and fails the run whether or not the plan names it.
  assert.deepEqual(unfinished({ ...skipped, swift: "cancelled" }, ["swift"]), ["swift: cancelled"]);
  assert.deepEqual(unfinished({ js: "failure" }, []), ["js: failure"]);
  assert.deepEqual(unfinished({ rust: "skipped" }, []), ["rust: skipped"]);
});

test("the CI job waits for every other job of ci.yml", () => {
  const list = /^ {4}needs:\n((?: {6}- [a-z0-9-]+\n)+)/m.exec(ciJobs.get("ci") ?? "")?.[1] ?? "";
  const waited = new Set([...list.matchAll(/- ([a-z0-9-]+)/g)].map(([, id]) => id));
  assert.deepEqual(waited, new Set([...ciJobs.keys()].filter((id) => id !== "ci")));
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

test("the GPUI jobs and crates-io/build.ts share the root target dir without busting rust-cache", () => {
  for (const id of ["desktop", "macos"]) {
    const job = ciJobs.get(id) ?? "";
    assert.ok(
      !job.includes("CARGO_TARGET_DIR:"),
      `${id} must not override CARGO_TARGET_DIR at job level (Swatinem/rust-cache hashes CARGO_* env vars)`,
    );
    assert.ok(
      job.includes('CARGO_PROFILE_DEV_DEBUG: "0"'),
      `${id} must keep CARGO_PROFILE_DEV_DEBUG=0 to stay compact under cache limits`,
    );
  }
  const cratesBuild = readFileSync(join(root, "crates-io/build.ts"), "utf8");
  assert.ok(
    cratesBuild.includes('join(root, "target")') &&
      !cratesBuild.includes('join(root, "target/crates-io")'),
    "crates-io/build.ts must default CARGO_TARGET_DIR to the workspace target dir, never nested target/crates-io",
  );
});

test("the Swift checks draw on a simulator that is not booted, and build in the time a runner has", () => {
  const runTs = readFileSync(join(root, "swift/scripts/run.ts"), "utf8");
  const consumerTs = readFileSync(join(root, "swift-pm/consumer.ts"), "utf8");

  assert.ok(
    runTs.includes("COMPILER_INDEX_STORE_ENABLE=NO") &&
      runTs.includes("DEBUG_INFORMATION_FORMAT=dwarf"),
    "swift/scripts/run.ts must disable SourceKit index store and dSYM extraction in CI builds",
  );
  assert.ok(
    runTs.includes("-enable-incremental-file-hashing"),
    "a checkout gives every file a new time: compare them by content, or the DerivedData cache saves nothing",
  );
  assert.ok(
    !runTs.includes("SWIFT_COMPILATION_MODE=wholemodule") &&
      !consumerTs.includes("SWIFT_COMPILATION_MODE=wholemodule"),
    "avoid SWIFT_COMPILATION_MODE=wholemodule on 3-vCPU / 7 GB macOS CI VMs (causes single-core bottleneck and swap)",
  );
  // The first boot of a runner's simulator takes two to five minutes, most of what the job took.
  assert.ok(runTs.includes('"--standalone"'), "run the tests with `simctl spawn --standalone`");
  for (const [file, text] of Object.entries({ "run.ts": runTs, "consumer.ts": consumerTs })) {
    assert.ok(
      !/^\s*\[?\s*"(test|test-without-building)",$/m.test(text),
      `${file}: \`xcodebuild test\` boots the simulator`,
    );
    assert.ok(!/["']bootstatus["']/.test(text), `${file}: \`simctl bootstatus\` waits for a boot`);
  }
  assert.ok(
    !/["']boot["']/.test(consumerTs) &&
      !(ciJobs.get("swift") ?? "").includes("simctl") &&
      !releaseYaml.includes("run.ts boot"),
    "only the tests that need a device boot one (NEEDS_DEVICE in swift/scripts/run.ts)",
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
