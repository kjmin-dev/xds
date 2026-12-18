import assert from "node:assert/strict";
import { test } from "node:test";
import { meterPercent, resolveMeterTone } from "./meter.ts";

test("meterPercent clamps value into 0..100 and handles degenerate spans", () => {
  assert.equal(meterPercent(50, 0, 100), 50);
  assert.equal(meterPercent(-10, 0, 100), 0);
  assert.equal(meterPercent(150, 0, 100), 100);
  assert.equal(meterPercent(5, 10, 10), 0);
});

test("resolveMeterTone follows HTML meter optimum regions when auto", () => {
  assert.equal(resolveMeterTone({ value: 50 }), "accent");
  assert.equal(resolveMeterTone({ value: 50, tone: "danger" }), "danger");
  // Optimum in low region (20 < low 40): low -> success, middle -> warning, high -> danger
  assert.equal(resolveMeterTone({ value: 25, low: 40, high: 80, optimum: 20 }), "success");
  assert.equal(resolveMeterTone({ value: 60, low: 40, high: 80, optimum: 20 }), "warning");
  assert.equal(resolveMeterTone({ value: 90, low: 40, high: 80, optimum: 20 }), "danger");
  // Optimum in high region (90 > high 80): high -> success, middle -> warning, low -> danger
  assert.equal(resolveMeterTone({ value: 92, low: 40, high: 80, optimum: 90 }), "success");
  assert.equal(resolveMeterTone({ value: 60, low: 40, high: 80, optimum: 90 }), "warning");
  assert.equal(resolveMeterTone({ value: 10, low: 40, high: 80, optimum: 90 }), "danger");
});
