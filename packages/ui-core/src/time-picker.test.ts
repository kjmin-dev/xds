import assert from "node:assert/strict";
import { test } from "node:test";
import { formatTime, parseIsoTime, timeOptions } from "./time-picker.ts";

const values = (options: readonly { value: string }[]) => options.map((option) => option.value);
// ICU puts a narrow no-break space before the day period, which the tests read as a space.
const plain = (text: string) => text.replaceAll(" ", " ");

test("only a strict 24-hour HH:MM time is read", () => {
  assert.equal(parseIsoTime("09:30"), 570);
  assert.equal(parseIsoTime("23:59"), 1439);
  for (const wrong of ["9:30", "24:00", "12:60", "09:30:00", "", undefined]) {
    assert.equal(parseIsoTime(wrong), undefined, String(wrong));
  }
});

test("a time is shown on the locale's own clock", () => {
  assert.equal(plain(formatTime("09:30", "en-US")), "9:30 AM");
  assert.equal(plain(formatTime("21:05", "en-US")), "9:05 PM");
  assert.equal(formatTime("21:05", "en-GB"), "21:05");
  assert.equal(formatTime("nine", "en-US"), "");
});

test("the times run from min to max, step minutes apart", () => {
  assert.deepEqual(values(timeOptions({ min: "09:00", max: "11:00", step: 45 }, "en-GB")), [
    "09:00",
    "09:45",
    "10:30",
  ]);
  assert.equal(timeOptions({}, "en-GB").length, 48);
  assert.equal(timeOptions({}, "en-GB").at(-1)?.value, "23:30");
});

test("a step that is not a whole number of minutes in a day is taken as 30", () => {
  for (const step of [0, -15, 2.5, 2000]) {
    assert.equal(timeOptions({ step }, "en-GB").length, 48, String(step));
  }
});

test("a chosen time off the steps is offered in its place", () => {
  assert.deepEqual(
    values(timeOptions({ min: "09:00", max: "10:00", step: 30, value: "09:10" }, "en-GB")),
    ["09:00", "09:10", "09:30", "10:00"],
  );
});
