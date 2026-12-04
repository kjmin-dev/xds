/** A time of day without a date or a time zone, as `HH:MM` on a 24-hour clock. */
export type IsoTime = string;

/** Minutes from one time a TimePicker offers to the next, unless it is given a step. */
export const DEFAULT_STEP = 30;

const MINUTES_IN_DAY = 24 * 60;

/** Minutes after midnight of a strict `HH:MM` time, or `undefined` for anything else. */
export function parseTime(value: IsoTime | undefined): number | undefined {
  const match = value === undefined ? null : /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return undefined;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : undefined;
}

/** Minutes after midnight written as `HH:MM`. */
export function isoTime(minutes: number): IsoTime {
  const hours = Math.floor(minutes / 60);
  return `${String(hours).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

const formatters = new Map<string | undefined, Intl.DateTimeFormat>();

/**
 * The time as the field and the list show it: the locale's hours and minutes, on its own clock
 * ("9:30 AM", "09:30"), in the device's locale unless one is given. Formatted in UTC, so no
 * time zone moves it.
 */
export function formatTime(value: IsoTime, locale?: string): string {
  const minutes = parseTime(value);
  if (minutes === undefined) return "";
  let formatter = formatters.get(locale);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      minute: "2-digit",
      timeZone: "UTC",
    });
    formatters.set(locale, formatter);
  }
  return formatter.format(new Date(Date.UTC(2000, 0, 1, Math.floor(minutes / 60), minutes % 60)));
}

/**
 * The times a picker offers: from `min` to `max`, `step` minutes apart. A step that is not a
 * whole number of minutes from 1 to a day is taken as 30. A chosen time between two steps, or
 * outside them, is offered too, in its place, so the field and the list both show it. The same
 * as the web libraries' `timeOptions`.
 */
export function timeOptions(
  {
    min,
    max,
    step,
    value,
  }: { min?: IsoTime | undefined; max?: IsoTime | undefined; step?: number; value?: IsoTime },
  locale?: string,
): { value: IsoTime; label: string }[] {
  const first = parseTime(min) ?? 0;
  const last = parseTime(max) ?? MINUTES_IN_DAY - 1;
  const every =
    step !== undefined && Number.isInteger(step) && step >= 1 && step <= MINUTES_IN_DAY
      ? step
      : DEFAULT_STEP;
  const times: number[] = [];
  for (let minutes = first; minutes <= last; minutes += every) times.push(minutes);
  const chosen = parseTime(value);
  if (chosen !== undefined && !times.includes(chosen)) {
    times.push(chosen);
    times.sort((a, b) => a - b);
  }
  return times.map((minutes) => {
    const time = isoTime(minutes);
    return { value: time, label: formatTime(time, locale) };
  });
}
