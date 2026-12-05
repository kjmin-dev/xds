import assert from "node:assert/strict";
import { test } from "node:test";
import { clampProgress, progressRingGeometry, progressRingPercent } from "./progressRingMetrics.ts";

test("clampProgress clamps values to 0..1 and handles non-finite inputs", () => {
  assert.equal(clampProgress(-0.5), 0);
  assert.equal(clampProgress(0), 0);
  assert.equal(clampProgress(0.42), 0.42);
  assert.equal(clampProgress(1.8), 1);
  assert.equal(clampProgress(Number.NaN), 0);
  assert.equal(clampProgress(Number.POSITIVE_INFINITY), 0);
});

test("progressRingPercent returns rounded whole percentages", () => {
  assert.equal(progressRingPercent(0), 0);
  assert.equal(progressRingPercent(0.666), 67);
  assert.equal(progressRingPercent(1), 100);
  assert.equal(progressRingPercent(2), 100);
});

test("progressRingGeometry computes center, radius, circumference, and dashOffset", () => {
  const half = progressRingGeometry(48, 4, 0.5);
  assert.equal(half.center, 24);
  assert.equal(half.radius, 22);
  assert.equal(half.percent, 50);
  assert.ok(Math.abs(half.circumference - 2 * Math.PI * 22) < 1e-9);
  assert.ok(Math.abs(half.dashOffset - half.circumference * 0.5) < 1e-9);

  const full = progressRingGeometry(64, 5, 1);
  assert.equal(full.dashOffset, 0);
  assert.equal(full.percent, 100);

  const empty = progressRingGeometry(24, 3, 0);
  assert.equal(empty.dashOffset, empty.circumference);
  assert.equal(empty.percent, 0);
});
