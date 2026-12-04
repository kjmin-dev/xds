import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { plan } from "./affected.ts";
import {
  affectedJsPackages,
  budgetExceeded,
  localTasks,
  resolveQuietMode,
  tailOutput,
} from "./check-affected.ts";

const root = join(import.meta.dirname, "../../..");
const template = JSON.parse(readFileSync(join(root, "template.json"), "utf8")) as Parameters<
  typeof plan
>[1];

test("localTasks keeps inner-loop checks free of library consumer checks by default", () => {
  const files = ["packages/ui-vue/src/Button.vue"];
  const planned = plan(files, template);
  const tasks = localTasks(planned, files, { platform: "darwin" }).map((item) => item.task);
  assert.deepEqual(tasks, [
    "check:generated",
    "check:sorted",
    "check:changelog",
    "check:agents",
    "check:js",
    "check:rust",
  ]);
});

test("localTasks uses check:js:changed when fastJs is requested", () => {
  const files = ["packages/ui-vue/src/Button.vue"];
  const planned = plan(files, template);
  const tasks = localTasks(planned, files, { fastJs: true }).map((item) => item.task);
  assert.ok(tasks.includes("check:js:changed"));
  assert.ok(!tasks.includes("check:js"));
});

test("localTasks adds workflow lint only when workflow files change", () => {
  const files = [".github/workflows/ci.yml"];
  const planned = plan(files, template);
  const tasks = localTasks(planned, files).map((item) => item.task);
  assert.ok(tasks.includes("check:workflows"));
});

test("localTasks includes scoped consumer checks when libraries is enabled", () => {
  const files = ["packages/ui-vue/src/Button.vue"];
  const planned = plan(files, template, { clientLibraries: true });
  const items = localTasks(planned, files, { libraries: true, quick: true });
  const web = items.find((item) => item.task === "check:library-web");
  assert.deepEqual(web?.args, ["--frameworks", "vue", "--quick"]);
});

test("localTasks skips macOS-only GPUI tasks off macOS", () => {
  const files = ["crates/acme-ui/src/button.rs"];
  const planned = plan(files, template, { clientLibraries: true });
  const linux = localTasks(planned, files, { libraries: true, platform: "linux" }).map(
    (item) => item.task,
  );
  const macos = localTasks(planned, files, { libraries: true, platform: "darwin" }).map(
    (item) => item.task,
  );
  assert.ok(!linux.includes("check:desktop") && !linux.includes("check:library-gpui"));
  assert.ok(macos.includes("check:desktop") && macos.includes("check:library-gpui"));
});

test("localTasks skips macOS-only SwiftUI tasks off macOS", () => {
  const files = ["swift/ui/Sources/AcmeUI/Components/Button.swift"];
  const planned = plan(files, template, { clientLibraries: true });
  const linux = localTasks(planned, files, { libraries: true, platform: "linux" }).map(
    (item) => item.task,
  );
  const macos = localTasks(planned, files, { libraries: true, platform: "darwin" }).map(
    (item) => item.task,
  );
  assert.ok(!linux.includes("check:swift") && !linux.includes("check:library-swift"));
  assert.ok(macos.includes("check:swift") && macos.includes("check:library-swift"));
});

test("affectedJsPackages resolves owning packages and falls back to all on workspace configs", () => {
  const packages = [
    { name: "@acme/ui-core", path: "packages/ui-core" },
    { name: "@acme/ui-vue", path: "packages/ui-vue" },
    { name: "@acme/ci", path: "tools/ci" },
  ];
  assert.deepEqual(
    affectedJsPackages(["packages/ui-vue/src/Button.vue", "tools/ci/src/affected.ts"], packages),
    ["@acme/ci", "@acme/ui-vue"],
  );
  assert.equal(
    affectedJsPackages(["tsconfig.base.json", "packages/ui-vue/src/Button.vue"], packages),
    "all",
  );
  assert.deepEqual(affectedJsPackages(["AGENTS.md", ".claude/rules/web.md"], packages), []);
});

test("resolveQuietMode defaults to quiet under agent environments and honors overrides", () => {
  assert.equal(resolveQuietMode({}, {}), false);
  assert.equal(resolveQuietMode({ quiet: true }, {}), true);
  assert.equal(resolveQuietMode({}, { CLAUDECODE: "1" }), true);
  assert.equal(resolveQuietMode({}, { CODEX_CI: "1" }), true);
  assert.equal(resolveQuietMode({}, { ANTIGRAVITY_AGENT: "1" }), true);
  assert.equal(resolveQuietMode({}, { CLAUDECODE: "1", XDS_QUIET: "0" }), false);
  assert.equal(resolveQuietMode({ verbose: true }, { CLAUDECODE: "1", XDS_QUIET: "1" }), false);
  assert.equal(resolveQuietMode({}, { XDS_QUIET: "1" }), true);
});

test("tailOutput trims leading lines while keeping short output intact", () => {
  assert.equal(tailOutput("", 10), "");
  assert.equal(tailOutput("a\nb\n", 5), "a\nb");
  assert.equal(tailOutput("1\n2\n3\n4\n5\n", 2), "... (3 earlier lines omitted)\n4\n5");
});

test("budgetExceeded checks elapsed seconds against an optional budget", () => {
  assert.equal(budgetExceeded(1_000, 999_000, undefined), false);
  assert.equal(budgetExceeded(1_000, 240_999, 240), false);
  assert.equal(budgetExceeded(1_000, 241_000, 240), true);
});
