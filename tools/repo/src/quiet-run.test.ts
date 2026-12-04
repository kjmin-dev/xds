import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { runCaptured, tailLines } from "./quiet-run.ts";

const script = join(import.meta.dirname, "quiet-run.ts");

test("tailLines returns the whole text when within limit and truncates earlier lines otherwise", () => {
  assert.equal(tailLines("a\nb\nc\n", 5), "a\nb\nc");
  assert.equal(tailLines("1\n2\n3\n4\n5\n", 2), "... (3 earlier lines omitted)\n4\n5");
  assert.equal(tailLines("", 10), "");
});

test("quiet-run prints one PASS line for a noisy succeeding command", () => {
  const stdout = execFileSync(
    process.execPath,
    [script, "--", process.execPath, "-e", 'for (let i = 0; i < 50; i++) console.log("line " + i)'],
    { encoding: "utf8" },
  );
  const lines = stdout.trim().split("\n");
  assert.equal(lines.length, 1);
  assert.match(lines[0] ?? "", /^PASS \(\d+\.\ds\): /);
});

test("quiet-run writes full log and prints tail on failure", async () => {
  const dir = await mkdtemp(join(tmpdir(), "xds-quiet-run-test-"));
  const log = join(dir, "failure.log");
  try {
    const result = await runCaptured(process.execPath, [
      script,
      "--tail",
      "2",
      "--log",
      log,
      "--",
      process.execPath,
      "-e",
      'console.log("one\\ntwo\\nthree\\nfour"); process.exit(3)',
    ]);
    assert.equal(result.code, 3);
    assert.match(result.output, /FAIL \(exit 3, \d+\.\ds\): /);
    assert.ok(result.output.includes(`Full log: ${log}`));
    assert.ok(result.output.includes("... (2 earlier lines omitted)\nthree\nfour"));
    assert.equal(await readFile(log, "utf8"), "one\ntwo\nthree\nfour\n");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
