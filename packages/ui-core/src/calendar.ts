import type { IsoDate } from "./date-picker.ts";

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
