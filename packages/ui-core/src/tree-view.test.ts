import assert from "node:assert/strict";
import { test } from "node:test";
import { sameTreeSelection, treeAnchor, treeRange, treeStep, type TreeRow } from "./tree-view.ts";

const rows: TreeRow[] = [
  { id: "src", disabled: false },
  { id: "app", disabled: false },
  { id: "notes", disabled: false },
  { id: "lock", disabled: true },
  { id: "readme", disabled: false },
  { id: "docs", disabled: false },
];

test("a range holds the rows between its ends in the tree's order, whichever end is first", () => {
  assert.deepEqual(treeRange(rows, "app", "notes"), ["app", "notes"]);
  assert.deepEqual(treeRange(rows, "notes", "src"), ["src", "app", "notes"]);
  assert.deepEqual(treeRange(rows, "app", "app"), ["app"]);
});

test("a range never holds a disabled row, between its ends or at one of them", () => {
  assert.deepEqual(treeRange(rows, "app", "readme"), ["app", "notes", "readme"]);
  assert.deepEqual(treeRange(rows, "lock", "docs"), ["readme", "docs"]);
  assert.deepEqual(treeRange(rows, "notes", "lock"), ["notes"]);
  assert.deepEqual(treeRange(rows, "lock", "lock"), []);
});

test("a range to a row the tree does not show is empty, and from one is the row alone", () => {
  assert.deepEqual(treeRange(rows, "app", "gone"), []);
  assert.deepEqual(treeRange(rows, "gone", "notes"), ["notes"]);
});

test("the anchor is the row chosen while the tree shows it, and the focused row otherwise", () => {
  assert.equal(treeAnchor(rows, "app", "docs"), "app");
  assert.equal(treeAnchor(rows, undefined, "docs"), "docs");
  assert.equal(treeAnchor(rows, "gone", "docs"), "docs");
});

test("the arrows step over a disabled row and stop at the ends", () => {
  assert.equal(treeStep(rows, "app", "ArrowDown"), "notes");
  assert.equal(treeStep(rows, "notes", "ArrowDown"), "readme");
  assert.equal(treeStep(rows, "readme", "ArrowUp"), "notes");
  assert.equal(treeStep(rows, "docs", "ArrowDown"), undefined);
  assert.equal(treeStep(rows, "src", "ArrowUp"), undefined);
  assert.equal(treeStep(rows, "gone", "ArrowDown"), undefined);
});

test("Home and End go to the first and the last row that is not disabled", () => {
  const ends: TreeRow[] = [
    { id: "first", disabled: true },
    ...rows,
    { id: "last", disabled: true },
  ];
  assert.equal(treeStep(ends, "notes", "Home"), "src");
  assert.equal(treeStep(ends, "notes", "End"), "docs");
  assert.equal(treeStep([{ id: "only", disabled: true }], "only", "End"), undefined);
});

test("two selections are the same when they hold the same rows, in any order", () => {
  assert.equal(sameTreeSelection(["app", "src"], ["src", "app"]), true);
  assert.equal(sameTreeSelection(["app"], ["app", "src"]), false);
  assert.equal(sameTreeSelection(["app", "src"], ["app", "notes"]), false);
  assert.equal(sameTreeSelection([], []), true);
});
