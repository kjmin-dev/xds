import type { DateRange } from "../../src/date-range-picker.ts";
import { builder } from "../../src/preview/model.ts";

/** A Wednesday that is booked, in the week after the days chosen at first. */
export const BOOKED = "2026-03-18";

const isBooked = (_: unknown, day: string) => day === BOOKED;

type State = { day: string; due: string; stay: DateRange | undefined; moment: string | undefined };

/** Every field and calendar of days, each with one that is booked. */
export function unavailableDays() {
  const { ui, bind, el, screen } = builder<State>();
  return screen(
    { day: "2026-03-17", due: "2026-03-17", stay: undefined, moment: undefined },
    el(
      "div",
      {},
      ui.Calendar({ label: "Visit", locale: "en-US", ...bind("day"), isDateUnavailable: isBooked }),
      ui.DatePicker({ label: "Due", ...bind("due"), isDateUnavailable: isBooked }),
      ui.DateRangePicker({
        label: "Stay",
        placeholder: "No days",
        ...bind("stay"),
        min: "2026-03-05",
        max: "2026-03-31",
        isDateUnavailable: isBooked,
      }),
      ui.DateTimePicker({
        label: "Call",
        placeholder: "No day",
        value: (s) => s.moment,
        onValueChange: (_, moment) => ({ moment }),
        isDateUnavailable: isBooked,
      }),
      ui.Text({}, (s) => `Day: ${s.day}`),
      ui.Text({}, (s) => `Moment: ${s.moment ?? "none"}`),
    ),
  );
}
