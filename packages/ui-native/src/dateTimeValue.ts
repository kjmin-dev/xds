// What a DateTimePicker's value is made of and how a choice changes it. Kept apart from React
// Native so that Node's tests can hold it.
//
// It takes nothing from the modules of the calendar and of the times: a module they share would
// eject the pickers together.

/** A day as `YYYY-MM-DD`. */
type Day = string;
/** A time as `HH:mm`. */
type Time = string;

/** The time a day gets when it is the first thing chosen. */
const FIRST_TIME = "09:00";

/** The day and the time of a local `YYYY-MM-DDTHH:mm`, each left out where it is not one. */
export function dateTimeParts(value: string | undefined): {
  day: Day | undefined;
  time: Time | undefined;
} {
  const [day = "", rest = ""] = (value ?? "").split("T");
  const time = rest.slice(0, 5);
  return {
    day: /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : undefined,
    time: /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : undefined,
  };
}

export type DateTimeLimits = { min?: string | undefined; max?: string | undefined };

/** The first and the last moment, a day given without a time taken whole. */
function limits({ min, max }: DateTimeLimits) {
  const first = dateTimeParts(min);
  const last = dateTimeParts(max);
  return {
    first: first.day && `${first.day}T${first.time ?? "00:00"}`,
    last: last.day && `${last.day}T${last.time ?? "23:59"}`,
  };
}

/**
 * The times to offer on a day: from the time of `min` on the day of `min` alone, and up to the
 * time of `max` on the day of `max`. Any other day has all of them.
 */
export function timeLimits(
  day: Day | undefined,
  range: DateTimeLimits,
): { min: Time | undefined; max: Time | undefined } {
  const min = dateTimeParts(range.min);
  const max = dateTimeParts(range.max);
  return {
    min: day !== undefined && day === min.day ? min.time : undefined,
    max: day !== undefined && day === max.day ? max.time : undefined,
  };
}

/** A day and a time as one value, moved to the nearest that `min` and `max` allow. */
function within(day: Day, time: Time, range: DateTimeLimits): string {
  const { first, last } = limits(range);
  const value = `${day}T${time}`;
  // Written this way, an earlier moment sorts before a later one.
  if (first !== undefined && value < first) return first;
  if (last !== undefined && value > last) return last;
  return value;
}

/** The value once a day is chosen: it keeps the time there is. */
export function withDay(value: string | undefined, day: Day, range: DateTimeLimits): string {
  return within(day, dateTimeParts(value).time ?? FIRST_TIME, range);
}

/** The value once a time is chosen: of the day there is, or of today. */
export function withTime(
  value: string | undefined,
  time: Time,
  today: Day,
  range: DateTimeLimits,
): string {
  return within(dateTimeParts(value).day ?? today, time, range);
}

/** The day it is on the device at the instant `now`. */
export function dayOf(now: Date): Day {
  const pad = (part: number, digits: number) => String(part).padStart(digits, "0");
  return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1, 2)}-${pad(now.getDate(), 2)}`;
}

/** A locale that writes the time on a 24-hour clock, or none, for the device's own. */
export function clockLocale(use24Hour: boolean | undefined): string | undefined {
  return use24Hour ? "en-GB" : undefined;
}
