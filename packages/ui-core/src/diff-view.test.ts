import assert from "node:assert/strict";
import { test } from "node:test";
import { type DiffLine, splitDiffRows } from "./diff-view.ts";

const line = (type: string, content: string) => ({ type, content }) as DiffLine;
const pairs = (...lines: DiffLine[]) =>
  splitDiffRows(lines).map(({ left, right }) => [left?.content, right?.content]);

test("removals stand beside the additions after them, and not those before", () => {
  assert.deepEqual(
    pairs(
      line("context", "a"),
      line("removed", "b"),
      line("removed", "c"),
      line("added", "d"),
      line("removed", "e"),
      line("added", "f"),
      line("added", "g"),
    ),
    [
      ["a", "a"],
      ["b", "d"],
      ["c", undefined],
      ["e", "f"],
      [undefined, "g"],
    ],
  );
});

test("a line of an unknown type is one that did not change, and no line is lost", () => {
  const rows = splitDiffRows([
    line("unchanged", "a"),
    line("removed", "b"),
    line("", "c"),
    line("added", "d"),
  ]);
  assert.deepEqual(
    rows.map(({ left, right }) => [left?.type, left?.content, right?.type, right?.content]),
    [
      ["context", "a", "context", "a"],
      ["removed", "b", undefined, undefined],
      ["context", "c", "context", "c"],
      [undefined, undefined, "added", "d"],
    ],
  );
});
