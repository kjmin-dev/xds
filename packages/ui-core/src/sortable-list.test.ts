import assert from "node:assert/strict";
import { test } from "node:test";
import {
  nextSortablePlace,
  reorderSortableIds,
  sortableDropIndex,
  sortableEdgeScroll,
} from "./sortable-list.ts";

const items = [
  { id: "a", label: "A" },
  { id: "b", label: "B" },
  { id: "x", label: "X", disabled: true },
  { id: "c", label: "C" },
  { id: "d", label: "D" },
];
const order = (from: number, to: number) => reorderSortableIds(items, from, to).join("");

test("a move leaves a disabled row in its place, and the others go around it", () => {
  assert.equal(order(0, 1), "baxcd");
  assert.equal(order(0, 3), "bcxad");
  assert.equal(order(0, 4), "bcxda");
  assert.equal(order(4, 0), "daxbc");
});

test("a move to a disabled row's place, of one, or to nowhere changes nothing", () => {
  for (const [from, to] of [
    [0, 2],
    [2, 0],
    [1, 1],
    [0, 9],
    [9, 0],
  ] as const)
    assert.equal(order(from, to), "abxcd");
});

test("a button moves a row to the next place that is not a disabled row's", () => {
  assert.equal(nextSortablePlace(items, 1, 1), 3);
  assert.equal(nextSortablePlace(items, 3, -1), 1);
  assert.equal(nextSortablePlace(items, 0, -1), undefined);
  assert.equal(nextSortablePlace(items, 4, 1), undefined);
  assert.equal(nextSortablePlace(items.slice(0, 3), 1, 1), undefined);
});

test("a dragged row passes another once its edge is past that row's middle", () => {
  const rows = [
    { top: 0, height: 40 },
    { top: 48, height: 80 },
    { top: 136, height: 40, fixed: true },
    { top: 184, height: 40 },
  ];
  assert.equal(sortableDropIndex(rows, 0, 0), 0);
  assert.equal(sortableDropIndex(rows, 0, 48), 0);
  assert.equal(sortableDropIndex(rows, 0, 49), 1);
  // Over the fixed row it stays at the place before it.
  assert.equal(sortableDropIndex(rows, 0, 136), 1);
  assert.equal(sortableDropIndex(rows, 0, 165), 3);
  assert.equal(sortableDropIndex(rows, 3, -97), 1);
  assert.equal(sortableDropIndex(rows, 3, -9999), 0);
  assert.equal(sortableDropIndex(rows, 9, 10), 9);
});

test("a drag near an edge scrolls, faster the nearer, and in the middle does not", () => {
  assert.equal(sortableEdgeScroll(150, 0, 300), 0);
  assert.ok(sortableEdgeScroll(30, 0, 300) < 0);
  assert.ok(sortableEdgeScroll(5, 0, 300) < sortableEdgeScroll(30, 0, 300));
  assert.ok(sortableEdgeScroll(295, 0, 300) > sortableEdgeScroll(270, 0, 300));
  assert.equal(sortableEdgeScroll(900, 0, 300), sortableEdgeScroll(300, 0, 300));
  // A box too low for two edges still has a middle.
  assert.equal(sortableEdgeScroll(30, 0, 60), 0);
  assert.equal(sortableEdgeScroll(0, 10, 10), 0);
});
