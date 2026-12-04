import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { JOBS, needsOf, plan, RULES } from "./affected.ts";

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
      !template.common.some((path) => file === path || file.startsWith(`${path}/`)) &&
      !["template.json", "mise.lock"].includes(file) &&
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

test("a change to the shared web core checks every web library and what draws them", () => {
  const result = plan(["packages/ui-core/src/styles/components/button.css"], template);
  assert.deepEqual(result.web, ["react", "solid", "vue", "svelte"]);
  for (const job of ["js", "library-web", "a2ui-react", "desktop-electron", "build", "docs"]) {
    assert.ok(result.jobs.includes(job as never), job);
  }
  for (const job of ["desktop", "kotlin", "flutter", "library-gpui", "cli"]) {
    assert.ok(!result.jobs.includes(job as never), job);
  }
});

test("one framework's library checks that framework's package alone", () => {
  const result = plan(["packages/ui-vue/src/Button.vue"], template);
  assert.deepEqual(result.web, ["vue"]);
  assert.deepEqual(result.jobs, ["js", "rust", "build", "library-web"]);
});

test("Compose and Flutter run their own jobs, with the CLI from the build job", () => {
  assert.deepEqual(jobsFor("kotlin/ui/src/commonMain/kotlin/acme/ui/Button.kt"), [
    "rust",
    "kotlin",
    "build",
    "library-compose",
  ]);
  assert.deepEqual(jobsFor("flutter/ui/lib/src/button.dart"), [
    "rust",
    "flutter",
    "build",
    "library-flutter",
  ]);
});

test("the GPUI and SwiftUI libraries build their own CLI on macOS", () => {
  assert.deepEqual(jobsFor("crates/acme-ui/src/button.rs"), ["rust", "desktop", "library-gpui"]);
  assert.deepEqual(jobsFor("swift/ui/Sources/AcmeUI/Components/Button.swift"), [
    "rust",
    "swift",
    "library-swift",
  ]);
  assert.deepEqual(jobsFor("swift-pm/build.ts"), ["js", "rust", "library-swift"]);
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
  assert.deepEqual(jobsFor("npm/cli/build.ts"), ["js", "rust", "cli"]);
});

test("the tokens, the toolchains and the planner itself run every job", () => {
  for (const file of ["design/tokens/color.light.json", "mise.toml", "template.json"]) {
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
