import assert from "node:assert/strict";
import { test } from "node:test";
import {
  clockLocale,
  dateTimeParts,
  firstDay,
  dayOf,
  timeLimits,
  withDay,
  withTime,
} from "./dateTimeValue.ts";
import { timeOptions } from "./timeOptions.ts";

const TODAY = "2026-12-23";
const RANGE = { min: "2026-03-10T09:30", max: "2026-03-20T17:00" };

// behavior: DateTimePicker.picksDateAndTime
test("a day and a time chosen in either order are one local value", () => {
  const day = withDay("", "2026-03-12", {});
  assert.equal(day, "2026-03-12T09:00", "a day alone takes nine o'clock");
  assert.equal(withTime(day, "14:30", TODAY, {}), "2026-03-12T14:30");
  assert.equal(withTime(undefined, "14:30", TODAY, {}), "2026-12-23T14:30", "a time alone, today");
  assert.equal(withDay("2026-12-23T14:30", "2026-03-12", {}), "2026-03-12T14:30");
});

// behavior: DateTimePicker.staysInRange
test("what is reported is never outside min and max", () => {
  assert.equal(withDay("2026-03-12T08:00", "2026-03-10", RANGE), "2026-03-10T09:30");
  assert.equal(withDay("2026-03-12T18:00", "2026-03-20", RANGE), "2026-03-20T17:00");
  assert.equal(withDay("2026-03-12T18:00", "2026-03-15", RANGE), "2026-03-15T18:00");
  assert.equal(
    withTime("", "08:00", TODAY, RANGE),
    "2026-03-20T17:00",
    "today is past the last day",
  );
  // A limit without a time is the whole of its day.
  const days = { min: "2026-03-10", max: "2026-03-20" };
  assert.equal(withDay("2026-03-12T23:30", "2026-03-20", days), "2026-03-20T23:30");
  assert.equal(withDay("2026-03-12T00:30", "2026-03-10", days), "2026-03-10T00:30");
});

test("the times are limited on the first and the last day alone", () => {
  assert.deepEqual(timeLimits("2026-03-10", RANGE), { min: "09:30", max: undefined });
  assert.deepEqual(timeLimits("2026-03-20", RANGE), { min: undefined, max: "17:00" });
  assert.deepEqual(timeLimits("2026-03-15", RANGE), { min: undefined, max: undefined });
  assert.deepEqual(timeLimits(undefined, RANGE), { min: undefined, max: undefined });
  const oneDay = { min: "2026-03-10T09:30", max: "2026-03-10T11:00" };
  assert.deepEqual(timeLimits("2026-03-10", oneDay), { min: "09:30", max: "11:00" });
});

// behavior: DateTimePicker.hourCycle
test("use24Hour writes the times on a 24-hour clock, in any locale", () => {
  const labels = (locale: string | undefined) =>
    timeOptions({ min: "09:00", max: "21:30", step: 750 }, locale).map(({ label }) => label);
  // Some versions of the locale data write the first hours with a zero, and some without.
  assert.match(labels(clockLocale(true)).join(" "), /^0?9:00 21:30$/);
  assert.deepEqual(labels(clockLocale(false)), labels(undefined), "the device's own otherwise");
});

test("a value that is not a day or a time gives none", () => {
  assert.deepEqual(dateTimeParts("2026-03-12T14:30:59"), { day: "2026-03-12", time: "14:30" });
  assert.deepEqual(dateTimeParts("soon"), { day: undefined, time: undefined });
  assert.deepEqual(dateTimeParts("2026-03-12T25:00"), { day: "2026-03-12", time: undefined });
});

test("the day it is on the device is written with all its digits", () => {
  assert.equal(dayOf(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
  assert.equal(dayOf(new Date(2026, 10, 15)), "2026-11-15");
});

// behavior: DateTimePicker.keepsUnavailableDays
test("a time chosen first is of the first day from today on that can be chosen", () => {
  const isBooked = (day: string) => day === "2026-03-18" || day === "2026-03-19";
  assert.equal(firstDay("2026-03-18", {}, undefined), "2026-03-18");
  assert.equal(firstDay("2026-03-17", {}, isBooked), "2026-03-17");
  assert.equal(firstDay("2026-03-18", {}, isBooked), "2026-03-20");
  // From the first day that min allows, and never past max.
  assert.equal(firstDay("2026-03-01", { min: "2026-03-18T10:00" }, isBooked), "2026-03-20");
  assert.equal(firstDay("2026-03-18", { max: "2026-03-19T10:00" }, isBooked), undefined);
  // Today outside of them is held to the closest moment, as without a day that is booked.
  const until = { max: "2026-03-12T10:00" };
  const past = firstDay("2026-05-01", until, isBooked) ?? "";
  assert.equal(withTime(undefined, "20:00", past, until), "2026-03-12T10:00");
  assert.equal(
    firstDay("2026-03-18", {}, () => true),
    undefined,
  );
});
