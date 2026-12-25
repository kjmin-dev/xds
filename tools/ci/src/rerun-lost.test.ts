import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { decide, isLost, MAX_ATTEMPTS, type Run, type RunJob } from "./rerun-lost.ts";

const run: Run = {
  id: 1,
  event: "pull_request",
  conclusion: "failure",
  run_attempt: 1,
  head_sha: "abc",
};
const job = (name: string, conclusion: string, runner: string | null = "GitHub Actions 1") =>
  ({ name, conclusion, runner_name: runner, steps: runner ? [{}] : [] }) satisfies RunJob;
const passed = job("Kotlin", "success");
const lost = job("SwiftUI (macOS)", "cancelled", null);
const gate = job("CI", "failure");

test("a run that failed for want of a runner alone runs again", () => {
  assert.ok(isLost(lost));
  // GitHub gives an empty name as well as none.
  assert.ok(isLost({ ...lost, runner_name: "" }));
  assert.deepEqual(decide(run, [passed, lost, gate], "abc"), {
    rerun: true,
    reason: "no runner took SwiftUI (macOS)",
  });
});

test("a run in which a job failed on its own account is left to its author", () => {
  assert.ok(!decide(run, [lost, job("TypeScript", "failure"), gate], "abc").rerun);
  // A job that a runner had taken was stopped by its time limit, not by the want of one.
  assert.ok(!isLost(job("SwiftUI (macOS)", "cancelled")));
  assert.ok(!decide(run, [passed, gate], "abc").rerun);
});

test("a superseded run is left alone, so that it cannot cancel the one after it", () => {
  assert.ok(!decide({ ...run, conclusion: "cancelled" }, [lost, gate], "abc").rerun);
  assert.ok(!decide(run, [lost, gate], "def").rerun);
  assert.ok(!decide(run, [lost, gate], undefined).rerun);
  // On main each commit has a concurrency group of its own.
  assert.ok(decide({ ...run, event: "push" }, [lost, gate], "def").rerun);
});

test("the attempts end", () => {
  assert.ok(decide({ ...run, run_attempt: MAX_ATTEMPTS - 1 }, [lost, gate], "abc").rerun);
  assert.ok(!decide({ ...run, run_attempt: MAX_ATTEMPTS }, [lost, gate], "abc").rerun);
});

test("the workflow follows CI by its name, and runs nothing of a pull request's", () => {
  const read = (name: string) =>
    readFileSync(join(import.meta.dirname, "../../../.github/workflows", name), "utf8");
  const workflow = read("rerun-lost-runners.yml");
  assert.match(read("ci.yml"), /^name: CI$/m);
  assert.match(read("ci.yml"), /^ {4}name: CI$/m);
  assert.match(workflow, /^ {4}workflows: \[CI\]$/m);
  // Its token can write, so it checks out the default branch, as workflow_run does by itself.
  assert.ok(!/^\s+(ref|repository):/m.test(workflow));
});
