import { parseDate } from "@internationalized/date";
import { todayIso } from "./date-picker.ts";

export type DateTimePickerSize = "sm" | "md";

export type DateTimePickerBaseProps = {
  label: string;
  value?: string;
  defaultValue?: string;
  min?: string;
  max?: string;
  /**
   * Whether a day (`YYYY-MM-DD`) cannot be chosen, though it is between `min` and `max`. A time
   * chosen first is then of the first day from today on that can be.
   */
  isDateUnavailable?: ((day: string) => boolean) | undefined;
  step?: number;
  use24Hour?: boolean;
  placeholder?: string;
  description?: string;
  error?: string;
  /** The name the value is submitted under with a form, as `YYYY-MM-DDTHH:mm`. */
  name?: string;
  disabled?: boolean;
  /**
   * Shows a control in the field of the day that takes the day and the time away, while there is
   * a day. It calls `onClear`; a value that the app keeps is what the app then gives.
   */
  clearable?: boolean;
  size?: DateTimePickerSize;
};

export const DATE_TIME_PICKER_PARTS = {
  root: "acme-date-time-picker",
  label: "acme-date-time-picker__label",
  controls: "acme-date-time-picker__controls",
  slot: "acme-date-time-picker__slot",
  description: "acme-date-time-picker__description",
  error: "acme-date-time-picker__error",
} as const;

export type DateTimeParts = {
  date: string;
  time: string;
};

/** Splits an ISO local datetime (`YYYY-MM-DDTHH:mm`) into its date and time parts. */
export function parseDateTimeValue(value: string | undefined): DateTimeParts {
  if (!value) return { date: "", time: "" };
  const [rawDate = "", rawTime = ""] = value.split("T");
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : "";
  const timeMatch = /^(\d{2}:\d{2})/.exec(rawTime);
  return { date, time: timeMatch?.[1] ?? "" };
}

/** Combines a date (`YYYY-MM-DD`) and time (`HH:mm`) into a local ISO datetime string. */
export function formatDateTimeValue(date: string, time: string): string {
  if (!date && !time) return "";
  if (!date) return "";
  return `${date}T${time || "00:00"}`;
}

/** The time a day is given that is chosen before any time is. */
const DEFAULT_TIME = "09:00";

/** The ends of the range as whole values: a day alone takes in all of its times. */
function rangeOf(min: string | undefined, max: string | undefined) {
  const [first, last] = [parseDateTimeValue(min), parseDateTimeValue(max)];
  return {
    min: first.date && `${first.date}T${first.time || "00:00"}`,
    max: last.date && `${last.date}T${last.time || "23:59"}`,
  };
}

/**
 * The first and the last time to offer for `date`: those of `min` and `max` on their own days.
 * On the days between, and without a day, any time is in the range.
 */
export function dateTimeLimits(
  date: string,
  min: string | undefined,
  max: string | undefined,
): { min: string | undefined; max: string | undefined } {
  const [first, last] = [parseDateTimeValue(min), parseDateTimeValue(max)];
  return {
    min: (date && date === first.date && first.time) || undefined,
    max: (date && date === last.date && last.time) || undefined,
  };
}

/**
 * The day that a time chosen first is of: `today`, which `min` and `max` then hold, or the first
 * after it that can be chosen. None where there is none within a year, or up to `max`.
 */
export function firstDayToChoose(
  min: string | undefined,
  max: string | undefined,
  isDateUnavailable: ((day: string) => boolean) | undefined,
  today: string = todayIso(),
): string | undefined {
  const [first, last] = [parseDateTimeValue(min).date, parseDateTimeValue(max).date];
  const later = first && today < first ? first : today;
  const from = last && later > last ? last : later;
  if (!isDateUnavailable?.(from)) return today;
  for (let count = 1; count <= 366; count++) {
    const day = parseDate(from).add({ days: count }).toString();
    if (last && day > last) return undefined;
    if (!isDateUnavailable(day)) return day;
  }
  return undefined;
}

/**
 * The value once a day or a time was chosen: the other part stays as it was in `current`. A day
 * chosen first takes nine in the morning, and a time chosen first today. Held between `min` and
 * `max`.
 */
export function chooseDateTime(
  current: DateTimeParts,
  chosen: Partial<DateTimeParts>,
  min?: string,
  max?: string,
  today: string = todayIso(),
): string {
  const date = chosen.date || current.date || today;
  const time = chosen.time || current.time || DEFAULT_TIME;
  const value = formatDateTimeValue(date, time);
  const range = rangeOf(min, max);
  // Of one length and from the year down, they sort as the moments do.
  if (range.min && value < range.min) return range.min;
  return range.max && value > range.max ? range.max : value;
}
