import assert from "node:assert/strict";
import { test } from "node:test";
import { createRowHeights, drawnRuns, rowsNear } from "./tableWindow.ts";

const ids = Array.from({ length: 1000 }, (_, index) => `row-${index}`);

test("a row that was never drawn is as tall as the first ones are on average, for good", () => {
  const heights = createRowHeights();
  assert.equal(heights.offsets(ids).at(-1), 44_000);
  assert.equal(
    heights.measure([
      ["row-0", 40],
      ["row-1", 60],
      ["row-2", 0],
    ]),
    true,
  );
  const first = heights.offsets(ids);
  assert.deepEqual(Array.from(first.subarray(0, 5)), [0, 40, 100, 150, 200]);
  assert.equal(first.at(-1), 50_000);
  // Taller ones further on: those under them move by what they are taller, and by nothing else.
  assert.equal(heights.measure([["row-500", 90]]), false);
  const later = heights.offsets(ids);
  assert.equal(later[500], first[500]);
  assert.equal(later[501], (first[501] ?? 0) + 40);
  assert.equal(later.at(-1), 50_040);
  // Rows in another order take their heights along.
  assert.deepEqual([...heights.offsets(["row-500", "row-0"])], [0, 90, 130]);
  heights.clear();
  assert.equal(heights.offsets(ids).at(-1), 44_000);
});

test("the rows near a view are those in it, and as many before and after it", () => {
  const heights = createRowHeights();
  heights.measure([["row-0", 40]]);
  const offsets = heights.offsets(ids);
  // Under the view, where the table starts further down the page than the screen is tall.
  assert.deepEqual(rowsNear(offsets, -2000, 800), { start: 0, end: 10 });
  assert.deepEqual(rowsNear(offsets, 0, 800), { start: 0, end: 50 });
  // Rows 500 to 520 are in view.
  assert.deepEqual(rowsNear(offsets, 20_000, 800), { start: 480, end: 550 });
  assert.deepEqual(rowsNear(offsets, 39_200, 800), { start: 960, end: 1000 });
  // The table was scrolled out of the page.
  assert.deepEqual(rowsNear(offsets, 90_000, 800), { start: 990, end: 1000 });
  assert.deepEqual(rowsNear(new Float64Array(1), 0, 800), { start: 0, end: 0 });
  for (let top = 0; top < 39_200; top += 137) {
    const { start, end } = rowsNear(offsets, top, 800);
    assert.ok((offsets[start] ?? 0) <= Math.max(0, top - 800));
    assert.ok((offsets[end] ?? 0) >= Math.min(40_000, top + 1600));
    assert.ok(end - start <= 80);
  }
});

test("the runs drawn and the room between them are as tall as all the rows", () => {
  const heights = createRowHeights();
  heights.measure([["row-0", 40]]);
  const offsets = heights.offsets(ids);
  const near = { start: 480, end: 550 };
  assert.deepEqual(drawnRuns(offsets, near, undefined), [
    { ...near, room: 19_200 },
    { start: 1000, end: 1000, room: 18_000 },
  ]);
  for (const kept of [undefined, 0, 7, 479, 480, 549, 550, 998, 999, -1, 1000]) {
    const runs = drawnRuns(offsets, near, kept);
    const drawn = runs.flatMap(({ start, end }) =>
      Array.from({ length: end - start }, (_, index) => start + index),
    );
    const inRange = kept !== undefined && kept >= 0 && kept < 1000;
    assert.equal(drawn.length, inRange && (kept < 480 || kept >= 550) ? 71 : 70);
    assert.deepEqual(
      drawn,
      [...new Set(drawn)].toSorted((a, b) => a - b),
    );
    if (inRange) assert.ok(drawn.includes(kept));
    const rooms = runs.reduce((sum, { room }) => sum + room, 0);
    assert.equal(rooms + drawn.length * 40, 40_000, `with ${kept}`);
  }
  // Fewer rows than there were, as a filter leaves.
  const few = heights.offsets(ids.slice(0, 5));
  assert.deepEqual(drawnRuns(few, near, undefined), [
    { start: 5, end: 5, room: 200 },
    { start: 5, end: 5, room: 0 },
  ]);
});
