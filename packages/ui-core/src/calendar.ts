import { type DateValue, parseDate } from "@internationalized/date";
import { type IsoDate, keepDayFocused, openingDay, parseIsoDate } from "./date-picker.ts";

/** Calendar's props in every framework, short of `onChange`. */
export type CalendarBaseProps = {
  /** Accessible name of the inline calendar grid. */
  label: string;
  /** The chosen day (`YYYY-MM-DD`). Leave out while none is chosen. */
  value?: IsoDate | undefined;
  /** The first day that can be chosen. */
  min?: IsoDate | undefined;
  /** The last day that can be chosen. */
  max?: IsoDate | undefined;
  /**
   * Whether a day cannot be chosen, though it is between `min` and `max`: one that is booked, or
   * a day of the weekend. It is shown as the days outside them are, and the keys move over it.
   */
  isDateUnavailable?: ((day: IsoDate) => boolean) | undefined;
  disabled?: boolean;
  /** Names the previous-month button; falls back to `labels.previousMonth`. */
  previousLabel?: string;
  /** Names the next-month button; falls back to `labels.nextMonth`. */
  nextLabel?: string;
  /** Formats calendar headings and day names in a fixed BCP 47 locale on the web. */
  locale?: string;
};

export const CALENDAR_PARTS = {
  root: "acme-calendar",
  header: "acme-date-picker__header",
  title: "acme-date-picker__title",
  nav: "acme-date-picker__nav",
  grid: "acme-date-picker__grid",
  weekday: "acme-date-picker__weekday",
  day: "acme-date-picker__day",
} as const;

/**
 * Once the app has set another `value`: shows its month and gives its day the tab stop, as the
 * calendar opens on it in a DatePicker. A calendar without a day stays on the month it shows.
 */
export function showCalendarValue(
  api: { setFocusedValue(value: DateValue): void },
  props: Pick<CalendarBaseProps, "value" | "min" | "max">,
): void {
  if (parseIsoDate(props.value)) api.setFocusedValue(parseDate(openingDay(props)));
}

/**
 * Keeps the focus in one inline calendar, as `keepDayFocused` does in the one a field opens. That
 * one is modal, so a focus on nothing was lost from it. An inline one shares the page, and takes
 * back only a focus that was on a day or a button of its own that is gone or disabled.
 */
export function createCalendarFocus() {
  let held: HTMLElement | undefined;
  const isLost = () =>
    held !== undefined &&
    (!held.isConnected || (held instanceof HTMLButtonElement && held.disabled));
  return {
    /** Follows the focus while the calendar is on the page. Returns what stops it. */
    follow(calendar: HTMLElement): () => void {
      const enter = (event: FocusEvent) => {
        if (event.target instanceof HTMLElement) held = event.target;
      };
      const leave = ({ target, relatedTarget }: FocusEvent) => {
        if (relatedTarget) {
          held = undefined;
          return;
        }
        // To nothing: the person pressed the page beside it, or went to another window, or the
        // element is about to be taken away, which shows once it is.
        queueMicrotask(() => {
          if (held === target && document.activeElement !== target && !isLost()) held = undefined;
        });
      };
      calendar.addEventListener("focusin", enter);
      calendar.addEventListener("focusout", leave);
      return () => {
        calendar.removeEventListener("focusin", enter);
        calendar.removeEventListener("focusout", leave);
      };
    },
    /** After a render in which the focused day or the month changed. */
    keep(calendar: HTMLElement | null | undefined): void {
      const active = document.activeElement;
      if ((active === null || active === document.body) && !isLost()) return;
      keepDayFocused(true, calendar);
    },
  };
}
