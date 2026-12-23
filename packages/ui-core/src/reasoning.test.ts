import assert from "node:assert/strict";
import { test } from "node:test";
import { countSeconds, reasoningDuration } from "./reasoning.ts";

test("seconds are reported once each, and none after the count was stopped", (context) => {
  context.mock.timers.enable({ apis: ["Date", "setTimeout"] });
  const seen: number[] = [];
  const stop = countSeconds((seconds) => seen.push(seconds));
  context.mock.timers.tick(999);
  assert.deepEqual(seen, [0]);
  context.mock.timers.tick(1);
  context.mock.timers.tick(1000);
  assert.deepEqual(seen, [0, 1, 2]);
  stop();
  context.mock.timers.tick(5000);
  assert.deepEqual(seen, [0, 1, 2]);
});

test("the app's duration wins over the count", () => {
  assert.equal(reasoningDuration(undefined, undefined), undefined);
  assert.equal(reasoningDuration(undefined, 7), "7s");
  assert.equal(reasoningDuration(1420, 7), "1.4s");
  assert.equal(reasoningDuration(0, undefined), "0ms");
});
