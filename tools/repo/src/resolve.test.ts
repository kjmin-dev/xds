import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { hasConflictMarkers, resolve } from "./resolve.ts";

// The generator of the test's repository: the source's lines on one, in capitals, so that any
// two changes to the source change the same generated line.
const generate = (source: string) =>
  `${source.split("\n").filter(Boolean).join(" ").toUpperCase()}\n`;
const GENERATOR = `
const fs = require("node:fs");
const source = fs.readFileSync("source.txt", "utf8");
if (source.includes("<<<<<<<")) process.exit(1);
fs.writeFileSync("generated.txt", (${generate.toString()})(source));
`;

/** A repository where two branches add a line to the source, and both regenerate. */
function conflicted(handResolved: boolean) {
  const root = mkdtempSync(join(tmpdir(), "resolve-"));
  const git = (...args: string[]) =>
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  const write = (path: string, content: string) => writeFileSync(join(root, path), content);
  const commit = (source: string, notes: string) => {
    write("source.txt", source);
    write("generated.txt", generate(source));
    write("notes.txt", notes);
    git("add", ".");
    git("commit", "--quiet", "-m", "change");
  };
  git("init", "--quiet", "--initial-branch=main");
  write("gen.cjs", GENERATOR);
  commit("alpha\nomega\n", "base\n");
  git("checkout", "--quiet", "-b", "other");
  commit("alpha\nbeta\nomega\n", handResolved ? "other\n" : "base\n");
  git("checkout", "--quiet", "main");
  // Far enough from the other's line that the source merges by itself.
  commit("alpha\nomega\nzeta\n", handResolved ? "main\n" : "base\n");
  try {
    git("merge", "--quiet", "other");
  } catch {
    // The conflict is the point.
  }
  return root;
}

test("a generated file in conflict is written again from the merged sources and staged", () => {
  const root = conflicted(false);
  try {
    assert.ok(hasConflictMarkers(readFileSync(join(root, "generated.txt"), "utf8")));
    const result = resolve({ root, build: ["node", "gen.cjs"], log: () => {} });
    assert.deepEqual(result, { staged: ["generated.txt"], left: [] });
    assert.equal(readFileSync(join(root, "generated.txt"), "utf8"), "ALPHA BETA OMEGA ZETA\n");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a conflict the build does not write is left for a person, and named", () => {
  const root = conflicted(true);
  try {
    const result = resolve({ root, build: ["node", "gen.cjs"], log: () => {} });
    assert.deepEqual(result, { staged: ["generated.txt"], left: ["notes.txt"] });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a build that cannot run on the sources stages nothing", () => {
  const root = conflicted(false);
  try {
    writeFileSync(join(root, "source.txt"), "<<<<<<< HEAD\n");
    const result = resolve({ root, build: ["node", "gen.cjs"], log: () => {} });
    assert.deepEqual(result.staged, []);
    assert.deepEqual(result.left, ["generated.txt"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("only git's own markers count as a conflict", () => {
  assert.ok(hasConflictMarkers("a\n<<<<<<< HEAD\nb\n=======\nc\n>>>>>>> other\n"));
  assert.ok(!hasConflictMarkers("Title\n=======\n\n<<<<<<<< eight\n"));
});
