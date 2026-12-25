import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { CORE_JOBS, JOBS, needsOf, plan, RULES } from "./affected.ts";

const root = join(import.meta.dirname, "../../..");
const template = JSON.parse(readFileSync(join(root, "template.json"), "utf8")) as Parameters<
  typeof plan
>[1];

const jobsFor = (...files: string[]) => plan(files, template).jobs;

test("every path template.json leaves out of a project has a rule, or lies in a target", () => {
  const within = (file: string, path: string) => file === path || file.startsWith(`${path}/`);
  const missing = template.exclude.filter(
    (path) =>
      !Object.keys(RULES).some((rule) => within(path, rule)) &&
      !template.targets.some((target) => target.paths.some((own) => within(path, own))),
  );
  assert.deepEqual(missing, [], "add these to RULES in affected.ts");
});

test("every file of the repository is mapped, so that none runs every job by accident", () => {
  const files = execFileSync("git", ["ls-files"], { cwd: root, encoding: "utf8" })
    .split("\n")
    .filter(Boolean);
  const unmapped = files.filter(
    (file) =>
      needsOf(file, template) === "all" &&
      !["template.json", ".github/workflows/ci.yml"].includes(file) &&
      !file.startsWith("tools/ci/"),
  );
  assert.deepEqual(unmapped, []);
});

test("a change to the documentation builds the site and nothing else", () => {
  assert.deepEqual(jobsFor("docs/web-library.md", "README.md"), ["rust", "docs"]);
});

test("a change to scoped agent rules runs only the template check", () => {
  assert.deepEqual(jobsFor(".claude/rules/web.md", "AGENTS.md"), ["rust"]);
});

test("client and token changes run only in-repo jobs on PRs, without external library E2Es", () => {
  const coreResult = plan(["packages/ui-core/src/styles/components/button.css"], template);
  assert.deepEqual(coreResult.web, []);
  assert.deepEqual(coreResult.jobs, [
    "js",
    "web-previews",
    "rust",
    "desktop-electron",
    "desktop-tauri",
    "docs",
  ]);

  assert.deepEqual(jobsFor("packages/ui-vue/src/Button.vue"), ["js", "web-previews", "rust"]);
  assert.deepEqual(jobsFor("kotlin/ui/src/commonMain/kotlin/acme/ui/Button.kt"), [
    "rust",
    "kotlin",
  ]);
  assert.deepEqual(jobsFor("flutter/ui/lib/src/button.dart"), ["rust", "flutter"]);
  assert.deepEqual(jobsFor("crates/acme-ui/src/button.rs"), ["rust", "desktop"]);
  assert.deepEqual(jobsFor("swift/ui/Sources/AcmeUI/Components/Button.swift"), ["rust", "swift"]);

  // The installers are checked on macOS when they change, and SwiftUI reads nothing of the tokens
  // but what the compiler writes under swift/, which a change to them changes as well.
  const core = CORE_JOBS.filter((job) => !job.endsWith("-macos"));
  for (const file of ["design/components.json", "mise.toml"]) {
    assert.deepEqual(jobsFor(file), core, file);
  }
  assert.deepEqual(
    jobsFor("design/tokens/color.light.json"),
    core.filter((job) => job !== "swift"),
  );
});

test("clientLibraries maps client changes to their scoped library consumer checks", () => {
  const vue = plan(["packages/ui-vue/src/Button.vue"], template, { clientLibraries: true });
  assert.deepEqual(vue.web, ["vue"]);
  assert.deepEqual(vue.jobs, ["js", "web-previews", "rust", "build", "library-web"]);

  assert.deepEqual(
    plan(["swift/ui/Sources/AcmeUI/Components/Button.swift"], template, { clientLibraries: true })
      .jobs,
    ["rust", "swift", "library-swift"],
  );
});

test("packaging, CLI, and design-build changes run their library consumer checks", () => {
  assert.deepEqual(jobsFor("swift-pm/build.ts"), ["js", "rust", "library-swift"]);
  assert.deepEqual(jobsFor("crates-io/build.ts"), ["js", "rust", "library-gpui"]);
  assert.deepEqual(jobsFor("pub-dev/build.ts"), ["js", "rust", "build", "library-flutter"]);
  const webPkg = plan(["npm/web/build.ts"], template);
  assert.deepEqual(webPkg.web, ["react", "solid", "vue", "svelte"]);
  assert.deepEqual(webPkg.jobs, ["js", "rust", "build", "library-web", "a2ui-react"]);
  assert.ok(jobsFor("cli/src/main.rs").includes("library-compose"));
  assert.ok(jobsFor("tools/design-build/src/emit.ts").includes("library-swift"));
});

test("what cannot change what a macOS job compares asks for no macOS runner", () => {
  const macos = ["swift", "cli-macos", "desktop-macos", "library-swift"];
  for (const file of [
    "tools/design-build/src/contrast.ts",
    "tools/design-build/src/locales.test.ts",
    "tools/ci/src/workflow-perf.test.ts",
    "design/theme-contract.json",
    "design/themes/ocean.json",
    "cli/src/a2ui.rs",
    "cli/src/mcp.rs",
    "cli/tests/cli.rs",
    "cli/overlay/AGENTS.md",
    "maven/consumer.ts",
    "npm/registry-metadata.test.ts",
    "packages/ui/src/Button.tsx",
    "mise.lock",
    ".gitignore",
  ]) {
    const jobs = jobsFor(file).filter((job) => macos.includes(job));
    assert.deepEqual(jobs, file === "mise.lock" ? ["swift"] : [], file);
  }
  // What makes, copies and exports a project's files does, and so does what compiles it.
  for (const file of ["cli/src/eject.rs", "cli/src/render.rs", "tools/design-build/src/emit.ts"]) {
    assert.ok(jobsFor(file).includes("library-swift"), file);
    assert.ok(jobsFor(file).includes("library-gpui"), file);
  }
  assert.deepEqual(jobsFor("install.sh"), ["rust", "cli-macos"]);
  assert.deepEqual(jobsFor("crates/acme-ui/src/theme.rs"), ["rust", "desktop", "desktop-macos"]);
  assert.deepEqual(jobsFor("cli/src/self_update.rs"), ["rust", "cli", "cli-macos"]);
});

test("noLibraries strips external consumer checks for main branch cache-warming runs", () => {
  const mainRun = plan(["cli/src/main.rs", "npm/web/build.ts", "template.json"], template, {
    noLibraries: true,
  });
  assert.deepEqual(mainRun.web, []);
  assert.deepEqual(mainRun.jobs, [...CORE_JOBS]);
});

test("a change to the release workflow runs the test that holds it to the channels", () => {
  assert.deepEqual(jobsFor(".github/workflows/release.yml"), ["js", "rust"]);
});

test("the longest path decides", () => {
  assert.ok(jobsFor("npm/web/consumer/brand.json").includes("library-gpui"));
  assert.ok(!jobsFor("npm/web/consumer.ts").includes("library-gpui"));
  assert.deepEqual(jobsFor("maven/mirror.init.gradle"), [
    "js",
    "rust",
    "kotlin",
    "flutter",
    "build",
    "library-react-native",
    "library-compose",
    "library-flutter",
  ]);
  assert.deepEqual(jobsFor("npm/cli/build.ts"), ["js", "rust", "cli", "cli-macos"]);
});

test("template.json, ci.yml, and the planner itself run every job", () => {
  for (const file of ["template.json", ".github/workflows/ci.yml", "tools/ci/src/affected.ts"]) {
    assert.deepEqual(jobsFor(file), [...JOBS], file);
  }
  assert.deepEqual(plan(["tools/ci/src/affected.ts"], template).web, [
    "react",
    "solid",
    "vue",
    "svelte",
  ]);
});

test("a file nothing maps runs every job", () => {
  assert.deepEqual(jobsFor("somewhere/new.txt"), [...JOBS]);
});

test("--all runs every job", () => {
  assert.deepEqual(plan("all", template).jobs, [...JOBS]);
});
