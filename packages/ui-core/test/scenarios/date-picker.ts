import { builder, type Screen } from "../../src/preview/model.ts";
import { keep } from "./keep.ts";

// Far from any day the tests run on, so that no cell is today; a Tuesday, with a minimum five
// days earlier, in a month of 31 days.
export const DUE = { value: "2026-03-10", min: "2026-03-05", max: "2026-04-20" } as const;

export const START_PLACEHOLDER = "Choose a day";

export const START_ERROR = "Choose when the project starts.";

// The design preview's three date pickers, and one more with nothing chosen between DUE's min
// and max, for what today does.
export function datePicker(): Screen {
  const { ui, bind, screen } = builder<{
    due: string;
    start: string | undefined;
    review: string | undefined;
  }>();
  return screen({ due: DUE.value, start: undefined, review: undefined }, [
    ui.DatePicker({ label: "Due date", ...bind("due"), min: DUE.min, max: DUE.max }),
    ui.DatePicker({
      label: "Start date",
      placeholder: START_PLACEHOLDER,
      ...bind("start"),
      error: (state) => (state.start === undefined ? START_ERROR : undefined),
    }),
    ui.DatePicker({ label: "Locked", value: DUE.value, onChange: keep, disabled: true }),
    ui.DatePicker({
      label: "Review date",
      placeholder: START_PLACEHOLDER,
      ...bind("review"),
      min: DUE.min,
      max: DUE.max,
    }),
  ]);
}
