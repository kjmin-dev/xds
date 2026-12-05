import assert from "node:assert/strict";
import { test } from "node:test";
import { ratingAccessibilityValue, ratingAt, ratingCount, snapRating } from "./ratingValues.ts";

test("ratingCount draws whole stars, at least one, and five without a number", () => {
  assert.equal(ratingCount(5), 5);
  assert.equal(ratingCount(7.9), 7);
  assert.equal(ratingCount(0), 1);
  assert.equal(ratingCount(-3), 1);
  assert.equal(ratingCount(Number.NaN), 5);
  assert.equal(ratingCount(Number.POSITIVE_INFINITY), 5);
});

test("snapRating keeps a value inside the stars, on a whole star or a half", () => {
  assert.equal(snapRating(2.5, 5, true), 2.5);
  assert.equal(snapRating(2.7, 5, true), 2.5);
  assert.equal(snapRating(2.8, 5, true), 3);
  assert.equal(snapRating(2.5, 5, false), 3);
  assert.equal(snapRating(2.4, 5, false), 2);
  assert.equal(snapRating(9, 5, true), 5);
  assert.equal(snapRating(-1, 5, true), 0);
  assert.equal(snapRating(Number.NaN, 5, true), 0);
});

test("ratingAt chooses half a star from its leading half only where halves are allowed", () => {
  assert.equal(ratingAt(2, true, true), 2.5);
  assert.equal(ratingAt(2, false, true), 3);
  assert.equal(ratingAt(2, true, false), 3);
  assert.equal(ratingAt(0, true, true), 0.5);
});

test("ratingAccessibilityValue says a half rating and its maximum in words", () => {
  assert.deepEqual(ratingAccessibilityValue(2.5, 5), { min: 0, max: 5, now: 2.5, text: "2.5 / 5" });
  assert.deepEqual(ratingAccessibilityValue(3, 5), { min: 0, max: 5, now: 3, text: "3 / 5" });
  assert.deepEqual(ratingAccessibilityValue(0, 10), { min: 0, max: 10, now: 0, text: "0 / 10" });
});
