import assert from "node:assert/strict";
import { test } from "node:test";
import { progressRingMachineProps, progressRingPercent } from "./progress-ring.ts";

test("progressRingPercent clamps fractions to 0..100", () => {
  assert.equal(progressRingPercent(0), 0);
  assert.equal(progressRingPercent(0.645), 65);
  assert.equal(progressRingPercent(1), 100);
  assert.equal(progressRingPercent(-0.4), 0);
  assert.equal(progressRingPercent(1.8), 100);
  assert.equal(progressRingPercent(Number.NaN), 0);
});

test("progressRingMachineProps maps value into Zag progress 0..100 range", () => {
  const machine = progressRingMachineProps(0.42);
  assert.equal(machine.min, 0);
  assert.equal(machine.max, 100);
  assert.equal(machine.value, 42);
});
