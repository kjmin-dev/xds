import assert from "node:assert/strict";
import { test } from "node:test";
import { formatTime, parseTime, timeOptions } from "./timeOptions.ts";

const values = (options: readonly { value: string }[]) => options.map((option) => option.value);

test("a time is read only as HH:MM on a 24-hour clock", () => {
  assert.equal(parseTime("09:30"), 570);
  assert.equal(parseTime("23:59"), 1439);
  assert.equal(parseTime("24:00"), undefined);
  assert.equal(parseTime("9:30"), undefined);
  assert.equal(parseTime(undefined), undefined);
});

test("the times run from min to max, a step apart", () => {
  assert.deepEqual(values(timeOptions({ min: "08:00", max: "10:00", step: 45 }, "en-US")), [
    "08:00",
    "08:45",
    "09:30",
  ]);
  assert.equal(timeOptions({}, "en-US").length, 48);
  assert.equal(timeOptions({ step: 0 }, "en-US").length, 48);
});

test("a chosen time off the steps is offered in its place", () => {
  assert.deepEqual(values(timeOptions({ min: "09:00", max: "10:00", value: "09:10" }, "en-US")), [
    "09:00",
    "09:10",
    "09:30",
    "10:00",
  ]);
});

test("a time is shown on the locale's clock", () => {
  assert.equal(formatTime("14:05", "en-US").replace(/\s/gu, " "), "2:05 PM");
  assert.equal(formatTime("14:05", "en-GB"), "14:05");
  assert.equal(formatTime("nope", "en-US"), "");
});
