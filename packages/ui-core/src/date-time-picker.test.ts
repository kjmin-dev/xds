import assert from "node:assert/strict";
import { test } from "node:test";
import { chooseDateTime, dateTimeLimits, parseDateTimeValue } from "./date-time-picker.ts";

const MIN = "2026-03-10T10:00";
const MAX = "2026-03-12T17:30";
const none = { date: "", time: "" };

test("only the days of the range's ends limit the times", () => {
  assert.deepEqual(dateTimeLimits("2026-03-10", MIN, MAX), { min: "10:00", max: undefined });
  assert.deepEqual(dateTimeLimits("2026-03-11", MIN, MAX), { min: undefined, max: undefined });
  assert.deepEqual(dateTimeLimits("2026-03-12", MIN, MAX), { min: undefined, max: "17:30" });
  assert.deepEqual(dateTimeLimits("", MIN, MAX), { min: undefined, max: undefined });
});

test("choosing one part keeps the other", () => {
  const current = parseDateTimeValue("2026-03-11T14:30");
  assert.equal(chooseDateTime(current, { date: "2026-04-01" }), "2026-04-01T14:30");
  assert.equal(chooseDateTime(current, { time: "08:00" }), "2026-03-11T08:00");
});

test("a part chosen first is given the other", () => {
  assert.equal(chooseDateTime(none, { date: "2026-04-01" }), "2026-04-01T09:00");
  const today = "2026-05-06";
  assert.equal(
    chooseDateTime(none, { time: "08:00" }, undefined, undefined, today),
    "2026-05-06T08:00",
  );
});

test("the value is held inside the range", () => {
  assert.equal(chooseDateTime(none, { date: "2026-03-10" }, MIN, MAX), MIN);
  assert.equal(
    chooseDateTime(parseDateTimeValue("2026-03-11T20:00"), { date: "2026-03-12" }, MIN, MAX),
    MAX,
  );
  assert.equal(chooseDateTime(none, { time: "08:00" }, MIN, MAX, "2027-01-01"), MAX);
  // A day alone ends with its last minute.
  assert.equal(
    chooseDateTime(none, { date: "2026-03-12", time: "20:00" }, undefined, "2026-03-12"),
    "2026-03-12T20:00",
  );
});
