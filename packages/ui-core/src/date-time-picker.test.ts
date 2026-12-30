import assert from "node:assert/strict";
import { test } from "node:test";
import {
  chooseDateTime,
  dateTimeLimits,
  firstDayToChoose,
  parseDateTimeValue,
} from "./date-time-picker.ts";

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

test("a time chosen first is of the first day from today on that can be chosen", () => {
  const isBooked = (day: string) => day === "2026-03-18" || day === "2026-03-19";
  const first = (today: string, min?: string, max?: string) =>
    firstDayToChoose(min, max, isBooked, today);
  assert.equal(firstDayToChoose(undefined, undefined, undefined, "2026-03-18"), "2026-03-18");
  assert.equal(first("2026-03-17"), "2026-03-17");
  assert.equal(first("2026-03-18"), "2026-03-20");
  // From the first day that min allows, and never past max.
  assert.equal(first("2026-03-01", "2026-03-18T10:00"), "2026-03-20");
  assert.equal(first("2026-03-18", undefined, "2026-03-19T10:00"), undefined);
  // Today outside of them is held to the closest moment, as without a day that is booked.
  const past = first("2026-05-01", undefined, "2026-03-12T10:00");
  assert.equal(
    chooseDateTime({ date: "", time: "" }, { time: "20:00" }, undefined, "2026-03-12T10:00", past),
    "2026-03-12T10:00",
  );
  assert.equal(
    firstDayToChoose(undefined, undefined, () => true, "2026-03-18"),
    undefined,
  );
});
