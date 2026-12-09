import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ratingFocusIndex,
  ratingItems,
  ratingKeyNext,
  ratingMax,
  ratingStarState,
  ratingValue,
} from "./rating.ts";

test("ratingMax and ratingItems clamp invalid values and default to 5", () => {
  assert.equal(ratingMax(undefined), 5);
  assert.equal(ratingMax(Number.NaN), 5);
  assert.equal(ratingMax(0), 1);
  assert.equal(ratingMax(3.9), 3);
  assert.deepEqual(ratingItems(3), [1, 2, 3]);
});

test("ratingValue clamps and snaps to full or half steps", () => {
  assert.equal(ratingValue(2.6, 5, false), 3);
  assert.equal(ratingValue(2.6, 5, true), 2.5);
  assert.equal(ratingValue(-2, 5, true), 0);
  assert.equal(ratingValue(9, 5, false), 5);
  assert.equal(ratingValue(undefined, 5, true), 0);
});

test("ratingKeyNext moves by step, flips arrows in RTL, and sets Home to 0", () => {
  assert.equal(ratingKeyNext(2.5, "ArrowRight", 5, true, false), 3);
  assert.equal(ratingKeyNext(2.5, "ArrowLeft", 5, true, false), 2);
  assert.equal(ratingKeyNext(2.5, "ArrowRight", 5, true, true), 2);
  assert.equal(ratingKeyNext(2.5, "ArrowLeft", 5, true, true), 3);
  assert.equal(ratingKeyNext(2, "ArrowUp", 5, false, false), 3);
  assert.equal(ratingKeyNext(2, "ArrowDown", 5, false, false), 1);
  assert.equal(ratingKeyNext(3.5, "Home", 5, true, false), 0);
  assert.equal(ratingKeyNext(1, "End", 5, false, false), 5);
  assert.equal(ratingKeyNext(2, "Tab", 5, false, false), undefined);
});

test("ratingStarState computes labels, highlights, half stars, and single tab stop", () => {
  const halfStar = ratingStarState(3, 2.5, null, 5);
  assert.deepEqual(halfStar, {
    highlighted: true,
    half: true,
    checked: true,
    tabIndex: 0,
    label: "2.5 / 5",
  });
  const emptyFirst = ratingStarState(1, 0, null, 5);
  assert.equal(emptyFirst.tabIndex, 0);
  assert.equal(emptyFirst.checked, false);
  assert.equal(emptyFirst.label, "1 / 5");
  const disabledStar = ratingStarState(2, 2, null, 5, { disabled: true });
  assert.equal(disabledStar.tabIndex, -1);
  assert.equal(ratingFocusIndex(0, 5), 1);
  assert.equal(ratingFocusIndex(2.5, 5), 3);
});
