import assert from "node:assert/strict";
import { test } from "node:test";
import { countSeconds } from "./elapsed.ts";

// behavior: Reasoning.countsElapsed
test("counts up once a second, and leaves the last value and no timer when it stops", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const seen: number[] = [];
  const stop = countSeconds((seconds) => seen.push(seconds));
  t.mock.timers.tick(999);
  assert.deepEqual(seen, [0]);
  t.mock.timers.tick(1);
  t.mock.timers.tick(1000);
  t.mock.timers.tick(1000);
  assert.deepEqual(seen, [0, 1, 2, 3]);
  stop();
  t.mock.timers.tick(5000);
  assert.deepEqual(seen, [0, 1, 2, 3]);
});

test("a timer that comes late does not put the count behind", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const seen: number[] = [];
  const stop = countSeconds((seconds) => seen.push(seconds));
  // The app was in the background: the clock went on, and the timer did not.
  t.mock.timers.setTime(4300);
  t.mock.timers.tick(1000);
  assert.equal(seen.at(-1), 5);
  const heard = seen.length;
  t.mock.timers.tick(700);
  assert.deepEqual(seen.slice(heard), [6]);
  stop();
});
