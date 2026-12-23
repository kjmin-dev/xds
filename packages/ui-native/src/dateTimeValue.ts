// What a DateTimePicker's value is made of and how a choice changes it. Kept apart from React
// Native so that Node's tests can hold it.
import type { IsoDate } from "./calendarDays.ts";
import { type IsoTime, parseTime } from "./timeOptions.ts";

/** The time a day gets when it is the first thing chosen. */
const FIRST_TIME = "09:00";

/** The day and the time of a local `YYYY-MM-DDTHH:mm`, each left out where it is not one. */
export function dateTimeParts(value: string | undefined): {
  day: IsoDate | undefined;
  time: IsoTime | undefined;
} {
  const [day = "", rest = ""] = (value ?? "").split("T");
  const time = rest.slice(0, 5);
  return {
    day: /^\d{4}-\d{2}-\d{2}$/.test(day) ? (day as IsoDate) : undefined,
    time: parseTime(time) === undefined ? undefined : time,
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
  day: IsoDate | undefined,
  range: DateTimeLimits,
): { min: IsoTime | undefined; max: IsoTime | undefined } {
  const min = dateTimeParts(range.min);
  const max = dateTimeParts(range.max);
  return {
    min: day !== undefined && day === min.day ? min.time : undefined,
    max: day !== undefined && day === max.day ? max.time : undefined,
  };
}

/** A day and a time as one value, moved to the nearest that `min` and `max` allow. */
function within(day: IsoDate, time: IsoTime, range: DateTimeLimits): string {
  const { first, last } = limits(range);
  const value = `${day}T${time}`;
  // Written this way, an earlier moment sorts before a later one.
  if (first !== undefined && value < first) return first;
  if (last !== undefined && value > last) return last;
  return value;
}

/** The value once a day is chosen: it keeps the time there is. */
export function withDay(value: string | undefined, day: IsoDate, range: DateTimeLimits): string {
  return within(day, dateTimeParts(value).time ?? FIRST_TIME, range);
}

/** The value once a time is chosen: of the day there is, or of today. */
export function withTime(
  value: string | undefined,
  time: IsoTime,
  today: IsoDate,
  range: DateTimeLimits,
): string {
  return within(dateTimeParts(value).day ?? today, time, range);
}

/** A locale that writes the time on a 24-hour clock, or none, for the device's own. */
export function clockLocale(use24Hour: boolean | undefined): string | undefined {
  return use24Hour ? "en-GB" : undefined;
}
