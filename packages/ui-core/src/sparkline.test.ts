import assert from "node:assert/strict";
import { test } from "node:test";
import { sparklineBars, sparklinePoints } from "./sparkline.ts";

test("sparklinePoints handles empty, single, flat, and trending series", () => {
  assert.equal(sparklinePoints([]), "");
  assert.equal(sparklinePoints([10], 100, 20), "2.00,10.00 98.00,10.00");
  assert.equal(sparklinePoints([5, 5, 5], 100, 20), "2.00,10.00 50.00,10.00 98.00,10.00");
  assert.equal(sparklinePoints([0, 10], 100, 20), "2.00,18.00 98.00,2.00");
});

test("sparklineBars returns positive-height rects for each finite point", () => {
  assert.deepEqual(sparklineBars([]), []);
  const bars = sparklineBars([0, 50, 100], 96, 28);
  assert.equal(bars.length, 3);
  const [first, second, third] = bars;
  assert.ok(first && second && third);
  assert.ok(first.height >= 2);
  assert.ok(third.height > second.height);
  assert.equal(third.y, 0);
});
