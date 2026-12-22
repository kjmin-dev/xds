import assert from "node:assert/strict";
import { test } from "node:test";
import { clampTourStep, placeTourCard } from "./tour.ts";

const window = { x: 16, y: 16, width: 768, height: 568 };
const card = { width: 384, height: 160 };
const lit = (x: number, y: number, width = 100, height = 40) => ({ x, y, width, height });

test("a step outside the tour is its first or its last", () => {
  assert.deepEqual(
    [undefined, -1, 1, 1.9, 9].map((step) => clampTourStep(step, 3)),
    [0, 0, 1, 1, 2],
  );
  assert.equal(clampTourStep(2, 0), 0);
});

test("the card goes under its target, centered on it", () => {
  assert.deepEqual(placeTourCard(card, window, lit(350, 100), 8), {
    x: 208,
    y: 148,
    side: "below",
  });
});

test("near the bottom it goes over the target, and near a side it stays in the window", () => {
  assert.deepEqual(placeTourCard(card, window, lit(700, 500), 8), {
    x: 400,
    y: 332,
    side: "above",
  });
  assert.equal(placeTourCard(card, window, lit(0, 100), 8).x, 16);
});

test("beside a target that leaves no room it is on the side with more, inside the window", () => {
  const low = placeTourCard(card, window, lit(100, 120, 500, 400), 8);
  assert.deepEqual([low.side, low.y], ["above", 16]);
  const high = placeTourCard(card, window, lit(100, 60, 500, 400), 8);
  assert.deepEqual([high.side, high.y], ["below", 424]);
});

test("without a target it is in the middle, and a card larger than the window starts at its start", () => {
  assert.deepEqual(placeTourCard(card, window, undefined, 8), { x: 208, y: 220, side: "middle" });
  assert.deepEqual(placeTourCard({ width: 900, height: 900 }, window, undefined, 8), {
    x: 16,
    y: 16,
    side: "middle",
  });
});
