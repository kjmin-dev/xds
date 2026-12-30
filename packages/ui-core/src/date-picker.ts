import { space } from "@acme/tokens";
import { type DateValue, getLocalTimeZone, parseDate, today } from "@internationalized/date";
import * as datePicker from "@zag-js/date-picker";
import { buttonClass } from "./button.ts";
import type { WritingDirection } from "./direction.ts";
import { focusFromDisabled } from "./focus.ts";
import { type ComponentLabels, DEFAULT_LABELS } from "./labels.ts";

/** A day of the calendar without a time or a time zone, as `YYYY-MM-DD`. */
export type IsoDate = string;

/** DatePicker's props in every framework, short of `onChange`. */
export type DatePickerBaseProps = {
  /** Always visible, like a TextField's. */
  label: string;
  /** The chosen day. Leave it out while none is chosen. */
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
  /** Shown in the field while no day is chosen. */
  placeholder?: string;
  /** Help shown under the field. Replaced by `error` while there is one. */
  description?: string;
  /** What is wrong and how to fix it. Clear it when the value changes. */
  error?: string | undefined;
  /** The name the day is submitted under with a form, as `YYYY-MM-DD`. */
  name?: string;
  disabled?: boolean;
  /**
   * Names the calendar's button to the month before, for assistive technology. The
   * `previousMonth` label of a `Labels` provider unless set.
   */
  previousLabel?: string;
  /** Names the button to the month after, as `previousLabel` does, from `nextMonth`. */
  nextLabel?: string;
  /**
   * Shows a control in the field that takes the day away, while there is one. It calls
   * `onClear`; a field that the app keeps shows what the app then gives it.
   */
  clearable?: boolean;
  /** Formats dates and calendar headings in a fixed locale (avoids SSR locale mismatches). */
  locale?: string;
};

/** Parses a strict calendar `YYYY-MM-DD` day, returning `undefined` for malformed or impossible dates. */
export function parseIsoDate(value: IsoDate | undefined): DateValue | undefined {
  if (value === undefined || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  try {
    const parsed = parseDate(value);
    return parsed.toString() === value ? parsed : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The day as the field shows it: the locale's medium form ("Mar 10, 2026", "2026. 3. 10.").
 * Read at noon UTC and formatted in UTC, so no time zone can move it to another day.
 */
export function formatDay(value: IsoDate, locale: string): string {
  if (!parseIsoDate(value)) return "";
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(`${value}T12:00:00Z`),
  );
}

/** Today where the page runs. */
export function todayIso(): IsoDate {
  return today(getLocalTimeZone()).toString();
}

/** `day`, or the nearer of `min` and `max` when it is outside them. */
export function clampDay(day: IsoDate, min?: IsoDate, max?: IsoDate): IsoDate {
  // Inverted bounds leave nothing to clamp between; keep `day` as given.
  if (min !== undefined && max !== undefined && min > max) return day;
  // Strings of the same form sort as the days they name.
  if (min !== undefined && day < min) return min;
  if (max !== undefined && day > max) return max;
  return day;
}

/**
 * The day that has the focus when the calendar opens, whose month it shows: the chosen day, or
 * today while none is, held between `min` and `max`.
 */
export function openingDay(
  props: Pick<DatePickerBaseProps, "value" | "min" | "max">,
  now: IsoDate = todayIso(),
): IsoDate {
  const valid = (value: IsoDate | undefined) => (parseIsoDate(value) ? value : undefined);
  return clampDay(valid(props.value) ?? now, valid(props.min), valid(props.max));
}

/** The calendars whose months are those of the grid, though some count other years. */
const GRID_CALENDARS = ["gregory", "buddhist", "japanese", "roc"];

/**
 * The language of the names of the days and months, and of the field's form of a day: the
 * explicit `locale` prop if given, otherwise the page's language (falling back to English on SSR).
 * The grid is of Gregorian months, so a locale that writes days in a calendar of other months, as
 * Persian does, writes them in the Gregorian one here.
 */
export function datePickerLocale(locale?: string): string {
  const tag = locale ?? (typeof navigator === "undefined" ? "en-US" : navigator.language);
  const { calendar } = new Intl.DateTimeFormat(tag).resolvedOptions();
  if (GRID_CALENDARS.includes(calendar)) return tag;
  return new Intl.Locale(tag, { calendar: "gregory" }).toString();
}

/** The ids of the parts the library names itself, under the DatePicker's own id. */
export function datePickerIds(id: string) {
  return {
    label: `${id}-label`,
    value: `${id}-value`,
    description: `${id}-description`,
    error: `${id}-error`,
  };
}

type Ids = ReturnType<typeof datePickerIds>;

/**
 * Zag's date-picker machine, which reads the day it is once, as the field is first drawn: on a
 * page left open over midnight it would go on marking the day before. This one reads it again as
 * the calendar opens and as its focused day moves.
 */
export const datePickerMachine: datePicker.Machine = /* @__PURE__ */ rereadingToday(
  datePicker.machine,
);

function rereadingToday(machine: datePicker.Machine): datePicker.Machine {
  const actions = machine.implementations?.actions;
  type Action = NonNullable<NonNullable<typeof actions>["setToday"]>;
  const withToday =
    (action: Action | undefined): Action =>
    (params) => {
      action?.(params);
      actions?.setToday?.(params);
    };
  return {
    ...machine,
    implementations: {
      ...machine.implementations,
      actions: {
        ...actions,
        resetView: withToday(actions?.resetView),
        setStartValue: withToday(actions?.setStartValue),
      },
    },
  };
}

/**
 * What the props of one day are asked of Zag by: a day the app says is unavailable is drawn as one
 * outside `min` and `max`. That it is not chosen, by a press or by a key, is the machine's own rule
 * (`unavailable`).
 */
export function dayCell(
  day: DateValue,
  props: { isDateUnavailable?: ((day: IsoDate) => boolean) | undefined },
): { value: DateValue; disabled: boolean } {
  return { value: day, disabled: props.isDateUnavailable?.(day.toString()) === true };
}

/**
 * The props of Zag's date-picker machine for a DatePicker. `onChange` gets the chosen day as
 * `YYYY-MM-DD`. One month of days and nothing else: no text input (the field is a button), no
 * month or year views, and no days of the months around it.
 */
export function datePickerMachineProps(
  props: DatePickerBaseProps,
  options: {
    id: string;
    locale: string;
    onChange: (value: IsoDate) => void;
    gutter?: number;
    /** The labels of the closest `Labels` provider, for those the props leave out. */
    labels?: ComponentLabels;
    /** The direction around the field: the arrow keys go the way they point. */
    dir?: WritingDirection;
  },
): datePicker.Props {
  const value = parseIsoDate(props.value);
  const min = parseIsoDate(props.min);
  const max = parseIsoDate(props.max);
  const { isDateUnavailable } = props;
  return {
    id: options.id,
    locale: options.locale,
    dir: options.dir,
    value: value === undefined ? [] : [value],
    min,
    max,
    unavailable: isDateUnavailable && ((date) => isDateUnavailable(date.toString())),
    defaultFocusedValue: parseDate(openingDay(props)),
    onValueChange: (details) => {
      const next = details.value[0];
      if (next !== undefined) options.onChange(next.toString());
    },
    disabled: props.disabled,
    invalid: props.error !== undefined,
    // Zag gives `name` to its text input, which is not drawn: each library draws a hidden input
    // of its own for a form.
    allowOutsideDaySelection: false,
    minView: "day",
    maxView: "day",
    positioning: { placement: "bottom-start", gutter: options.gutter ?? space[1] },
    translations: datePickerTranslations(props, options.labels),
  };
}

/**
 * Zag's strings that the calendar shows assistive technology. A day is named by its long
 * localized name alone ("Tuesday, March 10, 2026"): its grid cell says whether it is selected
 * and whether it is today, where Zag would add English words for both. The month buttons take
 * `previousLabel` and `nextLabel`, or else the `labels` of a provider. Zag's other strings name parts that are not drawn, or whose
 * names `datePickerTriggerAttrs` and `datePickerContentAttrs` replace.
 */
export function datePickerTranslations(
  props: Pick<DatePickerBaseProps, "previousLabel" | "nextLabel">,
  labels: ComponentLabels = DEFAULT_LABELS,
): datePicker.IntlTranslations {
  return {
    dayCell: (state) => state.valueText,
    previousTrigger: () => props.previousLabel ?? labels.previousMonth,
    nextTrigger: () => props.nextLabel ?? labels.nextMonth,
  };
}

/**
 * Spread over Zag's props of the field, the trigger, after them: a button that says it opens a
 * dialog, the calendar, named by the chosen day (or the placeholder) and then the label, as a
 * Select's field is, and described by the help or the error. Zag's English name ("Open
 * calendar") goes. The error is said in the description, so the button does not
 * claim to be invalid; `data-invalid` draws the field's error border.
 */
export function datePickerTriggerAttrs(
  props: Pick<DatePickerBaseProps, "error" | "description">,
  ids: Ids,
) {
  const invalid = props.error !== undefined;
  return {
    "aria-label": undefined,
    "aria-haspopup": "dialog",
    "aria-labelledby": `${ids.value} ${ids.label}`,
    "aria-describedby": invalid ? ids.error : props.description ? ids.description : undefined,
    "data-invalid": invalid ? "" : undefined,
  } as const;
}

/**
 * Spread over Zag's props of the calendar's surface, the content, after them: a dialog named
 * by the field's label, in place of Zag's `application` role and its English name.
 */
export function datePickerContentAttrs(ids: Ids) {
  return {
    role: "dialog",
    "aria-modal": "true",
    "aria-label": undefined,
    "aria-labelledby": ids.label,
  } as const;
}

/**
 * For the click handler of the field, ahead of Zag's: the calendar opens on the day
 * `openingDay` names. Zag goes back to the chosen day itself, but with none chosen it would open
 * on whatever day the focus was on when the calendar last closed.
 */
export function focusOpeningDay(
  api: { open: boolean; setFocusedValue(value: DateValue): void },
  props: Pick<DatePickerBaseProps, "value" | "min" | "max">,
): void {
  if (!api.open) api.setFocusedValue(parseDate(openingDay(props)));
}

/**
 * For the keydown handler of the calendar's surface: Tab and Shift+Tab go round the month
 * buttons that can be pressed and the focused day, as in a modal dialog. Zag would let the focus
 * leave, which closes the calendar without a choice.
 */
export function keepCalendarFocus(
  event: { key: string; shiftKey: boolean; preventDefault(): void },
  content: HTMLElement | null | undefined,
): void {
  if (event.key !== "Tab" || !content) return;
  event.preventDefault();
  const stops = [
    ...content.querySelectorAll<HTMLElement>('button:not(:disabled), [role="grid"] [tabindex="0"]'),
  ];
  const at = stops.indexOf(document.activeElement as HTMLElement);
  const next =
    at === -1
      ? event.shiftKey
        ? stops.length - 1
        : 0
      : (at + (event.shiftKey ? -1 : 1) + stops.length) % stops.length;
  stops[next]?.focus();
}

/**
 * After a render in which the focused day or the month changed, while the calendar is open:
 * puts the focus back on the focused day if the change took it off, as React Aria's calendar
 * does. Two changes take it off:
 *
 * - Zag focuses the day a key moves to a frame after the move, but a move held at `min` or
 *   `max` into another month shows that month a render later, which a framework that renders
 *   after the frame has not drawn yet: the day the focus was on is gone, and the focus with it.
 * - A month button pressed into the month of `min` or `max` is disabled with the focus on it,
 *   which the browser then drops to the page, where Tab is no longer held in the calendar.
 *
 * A focus elsewhere in the calendar, such as on a month button that can still be pressed, stays
 * where it is.
 */
export function keepDayFocused(open: boolean, content: HTMLElement | null | undefined): void {
  // A DateRangePicker shows a grid for each month.
  const grids = open && content ? [...content.querySelectorAll('[role="grid"]')] : [];
  if (!content || grids.length === 0) return;
  const active = document.activeElement;
  const lost =
    active === null ||
    active === document.body ||
    active === content ||
    grids.some((grid) => grid.contains(active)) ||
    (active instanceof HTMLButtonElement && active.disabled && content.contains(active));
  if (!lost) return;
  const day =
    content.querySelector<HTMLElement>('[role="grid"] [data-focus]:not([data-outside-range])') ??
    content.querySelector<HTMLElement>('[role="grid"] [tabindex="0"]:not([data-outside-range])');
  if (!day || day === active) return;
  focusFromDisabled(day, { preventScroll: true });
}

/**
 * The classes of the calendar's month buttons: the `__nav` part, which button.css draws as a
 * small ghost IconButton.
 */
export const DATE_PICKER_NAV_CLASS = `acme-date-picker__nav ${buttonClass({
  variant: "ghost",
  size: "sm",
  iconButton: true,
})}`;
