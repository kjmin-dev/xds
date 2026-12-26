import assert from "node:assert/strict";
import { test } from "node:test";
import { type DiffLine, splitDiffRows } from "./diffLines.ts";

const pairs = (...lines: [type: string | undefined, content: string][]) =>
  splitDiffRows(lines.map(([type, content]) => ({ type, content }) as DiffLine)).map(
    ({ left, right }) => `${left?.content ?? "-"}|${right?.content ?? "-"}`,
  );

test("removals are beside the additions after them, and context beside itself", () => {
  assert.deepEqual(
    pairs(["context", "a"], ["removed", "b"], ["removed", "c"], ["added", "d"], ["context", "e"]),
    ["a|a", "b|d", "c|-", "e|e"],
  );
  assert.deepEqual(pairs(["added", "a"], ["removed", "b"], ["added", "c"]), ["-|a", "b|c"]);
});

test("a line of a type that is not known is context", () => {
  assert.deepEqual(pairs(["removed", "a"], ["unchanged", "b"], ["added", "c"], [undefined, "d"]), [
    "a|-",
    "b|b",
    "-|c",
    "d|d",
  ]);
});
