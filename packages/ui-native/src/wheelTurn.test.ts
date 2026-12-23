import assert from "node:assert/strict";
import { test } from "node:test";
import { wheelFollows, wheelRests, wheelRow, wheelSettles, wheelStep } from "./wheelTurn.ts";

const ROW = 44;
const options = ["a", "b", "c", "d", "e"].map((value) => ({
  value,
  disabled: value === "c" || value === "d",
}));

// behavior: WheelPicker.settlesOnOption
test("a wheel that comes to rest reports the option under its middle, past disabled ones", () => {
  assert.deepEqual(wheelRests(options, ROW, ROW, 0), { row: 1, report: "b" });
  assert.deepEqual(wheelRests(options, 4 * ROW + 5, ROW, 0), { row: 4, report: "e" });
  // On a disabled one, it goes on to the nearest that can be chosen.
  assert.deepEqual(wheelRests(options, 3 * ROW, ROW, 0), { row: 4, report: "e" });
  assert.deepEqual(wheelRests(options, 2 * ROW, ROW, 4), { row: 1, report: "b" });
});

test("a wheel that comes back to the chosen option reports nothing", () => {
  assert.deepEqual(wheelRests(options, 3, ROW, 0), { row: 0 });
  assert.deepEqual(wheelRests(options, 2 * ROW, ROW, 1), { row: 1 });
  const none = options.map(({ value }) => ({ value, disabled: true }));
  assert.deepEqual(wheelRests(none, 2 * ROW, ROW, 0), { row: 0 });
  // A value that is not among the options has no row, and any option is news.
  assert.deepEqual(wheelRests(options, 0, ROW, -1), { row: 0, report: "a" });
});

test("of two options as near, the wheel takes the one it was turning to", () => {
  const middle = ["a", "b", "c"].map((value) => ({ value, disabled: value === "b" }));
  assert.equal(wheelSettles(middle, 1, 0), 2);
  assert.equal(wheelSettles(middle, 1, 2), 0);
});

// behavior: WheelPicker.followsValue
test("a value the app changes turns the wheel to it, which is no choice of the person's", () => {
  options.forEach((_, index) => {
    const to = wheelFollows(index, ROW, 9 * ROW, false);
    assert.equal(to, index * ROW);
    assert.equal(wheelRow(to, ROW, options.length), index);
    assert.equal(wheelRests(options, to, ROW, index).report, undefined);
  });
  assert.equal(wheelFollows(2, ROW, 2 * ROW + 0.4, false), undefined);
  // Not out of the hand of someone who is turning it.
  assert.equal(wheelFollows(2, ROW, 0, true), undefined);
  // Bouncing past either end.
  assert.equal(wheelRow(-30, ROW, 5), 0);
  assert.equal(wheelRow(900, ROW, 5), 4);
});

test("a screen reader's step goes past disabled options and stops at the ends", () => {
  assert.equal(wheelStep(options, 1, 1), 4);
  assert.equal(wheelStep(options, 4, -1), 1);
  assert.equal(wheelStep(options, 4, 1), undefined);
  assert.equal(wheelStep(options, 0, -1), undefined);
});
