import type { SelectOption } from "./select.ts";

/** A time of day without a date or a time zone, as `HH:MM` on a 24-hour clock. */
export type IsoTime = string;

/** TimePicker's props in every framework, short of `onChange`. */
export type TimePickerBaseProps = {
  /** Always visible, like a TextField's. */
  label: string;
  /**
   * The chosen time, `undefined` while none is chosen. Leave it out for a picker that keeps its
   * own choice, from `defaultValue`: it is controlled whenever `value` is given, even as
   * `undefined`.
   */
  value?: IsoTime | undefined;
  /** The first choice of a picker that keeps its own, without `value`. */
  defaultValue?: IsoTime | undefined;
  /** The first time offered. Midnight unless set. */
  min?: IsoTime | undefined;
  /** The last time that may be offered. A minute to midnight unless set. */
  max?: IsoTime | undefined;
  /** Minutes from one time offered to the next, from `min`. 30 unless set. */
  step?: number;
  /** Shown in the field while no time is chosen. */
  placeholder?: string;
  /** Help shown under the field. Replaced by `error` while there is one. */
  description?: string;
  /** What is wrong and how to fix it. Clear it when the value changes. */
  error?: string | undefined;
  /** The name the time is submitted under with a form, as `HH:MM`. */
  name?: string;
  disabled?: boolean;
  /**
   * Shows a control in the field that takes the time away, while there is one. It calls
   * `onClear`; a field that the app keeps shows what the app then gives it.
   */
  clearable?: boolean;
  /** Formats the times in a fixed locale (avoids SSR locale mismatches). */
  locale?: string;
};

export const TIME_PICKER_DEFAULT_STEP = 30;

const MINUTES_IN_DAY = 24 * 60;

/** Minutes after midnight of a strict `HH:MM` time, or `undefined` for anything else. */
export function parseIsoTime(value: IsoTime | undefined): number | undefined {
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

const TIME_FORMATTERS = new Map<string, Intl.DateTimeFormat>();

function timeFormatter(locale: string): Intl.DateTimeFormat {
  let formatter = TIME_FORMATTERS.get(locale);
  if (!formatter) {
    if (TIME_FORMATTERS.size >= 32) {
      const oldest = TIME_FORMATTERS.keys().next().value;
      if (oldest !== undefined) TIME_FORMATTERS.delete(oldest);
    }
    formatter = new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      minute: "2-digit",
      timeZone: "UTC",
    });
    TIME_FORMATTERS.set(locale, formatter);
  }
  return formatter;
}

/**
 * The time as the field and the list show it: the locale's hours and minutes, on its own clock
 * ("9:30 AM", "09:30", "오전 9:30"). Formatted in UTC, so no time zone moves it.
 */
export function formatTime(value: IsoTime, locale: string): string {
  const minutes = parseIsoTime(value);
  if (minutes === undefined) return "";
  return timeFormatter(locale).format(
    new Date(Date.UTC(2000, 0, 1, Math.floor(minutes / 60), minutes % 60)),
  );
}

/**
 * The times a picker offers: from `min` to `max`, `step` minutes apart. A step that is not a
 * whole number of minutes from 1 to a day is taken as 30. A chosen time between two steps, or
 * outside them, is offered too, in its place, so the field and the list both show it.
 */
export function timeOptions(
  { min, max, step, value }: Pick<TimePickerBaseProps, "min" | "max" | "step" | "value">,
  locale: string,
): SelectOption<IsoTime>[] {
  const first = parseIsoTime(min) ?? 0;
  const last = parseIsoTime(max) ?? MINUTES_IN_DAY - 1;
  const every =
    step !== undefined && Number.isInteger(step) && step >= 1 && step <= MINUTES_IN_DAY
      ? step
      : TIME_PICKER_DEFAULT_STEP;
  const times: number[] = [];
  for (let minutes = first; minutes <= last; minutes += every) times.push(minutes);
  const chosen = parseIsoTime(value);
  if (chosen !== undefined && !times.includes(chosen)) {
    times.push(chosen);
    times.sort((a, b) => a - b);
  }
  return times.map((minutes) => {
    const time = isoTime(minutes);
    return { value: time, label: formatTime(time, locale) };
  });
}

/** The locale times are shown in: the given one, or the browser's. */
export function timePickerLocale(locale?: string): string {
  return locale ?? (typeof navigator === "undefined" ? "en-US" : navigator.language);
}

/** The ids of the parts the library names itself, under the TimePicker's own id. */
export function timePickerIds(id: string) {
  return {
    value: `${id}-value`,
    description: `${id}-description`,
    error: `${id}-error`,
  };
}
