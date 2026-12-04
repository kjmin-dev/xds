import type { DateRange } from "../../src/date-range-picker.ts";
import { builder, type Screen } from "../../src/preview/model.ts";
import { DUE } from "./date-picker.ts";
import { keep } from "./keep.ts";

// A stay of four nights in DUE's month, of two nights at least and fourteen at most, between
// DUE's min and max.
export const STAY = { start: "2026-03-10", end: "2026-03-14" } as const;

export const STAY_BOUNDS = { min: DUE.min, max: DUE.max } as const;

export const STAY_LENGTH = { min: 2, max: 14 } as const;

export const LEAVE_PLACEHOLDER = "Choose the days";

export const LEAVE_ERROR = "Choose the days of your leave.";

// The design preview's three date range pickers, and a DatePicker that stands for the page
// behind the calendar.
export function dateRangePicker(): Screen {
  const { ui, bind, screen } = builder<{
    stay: DateRange;
    leave: DateRange | undefined;
    other: string;
  }>();
  return screen({ stay: STAY, leave: undefined, other: DUE.value }, [
    ui.DateRangePicker({
      label: "Stay",
      ...bind("stay"),
      ...STAY_BOUNDS,
      minLength: STAY_LENGTH.min,
      maxLength: STAY_LENGTH.max,
      startLabel: "Check-in",
      endLabel: "Check-out",
    }),
    ui.DateRangePicker({
      label: "Leave",
      placeholder: LEAVE_PLACEHOLDER,
      ...bind("leave"),
      error: (state) => (state.leave === undefined ? LEAVE_ERROR : undefined),
    }),
    ui.DateRangePicker({ label: "Locked range", value: STAY, onChange: keep, disabled: true }),
    ui.DatePicker({ label: "Other field", ...bind("other") }),
  ]);
}
