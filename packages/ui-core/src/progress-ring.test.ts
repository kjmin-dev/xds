import assert from "node:assert/strict";
import { test } from "node:test";
import { progressRingPercent, progressRingState } from "./progress-ring.ts";

test("progressRingPercent clamps fractions to 0..100", () => {
  assert.equal(progressRingPercent(0), 0);
  assert.equal(progressRingPercent(0.645), 65);
  assert.equal(progressRingPercent(1), 100);
  assert.equal(progressRingPercent(-0.4), 0);
  assert.equal(progressRingPercent(1.8), 100);
  assert.equal(progressRingPercent(Number.NaN), 0);
});

test("progressRingState reports complete only at 100%", () => {
  assert.equal(progressRingState(0), "loading");
  assert.equal(progressRingState(42), "loading");
  assert.equal(progressRingState(100), "complete");
});
