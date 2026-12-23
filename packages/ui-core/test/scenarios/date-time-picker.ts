import { builder } from "../../src/preview/model.ts";

type State = { value: string };
const { ui, el, screen } = builder<State>();

/** One held to a few days, one that keeps its own value, one on a 24-hour clock, one disabled. */
export function dateTimePicker() {
  return screen(
    { value: "2026-03-11T14:30" },
    el(
      "div",
      {},
      ui.DateTimePicker({
        label: "Publish",
        value: (s) => s.value,
        min: "2026-03-10T10:00",
        max: "2026-03-12T17:30",
        onValueChange: (_, value) => ({ value }),
      }),
      ui.Text({}, (s) => `Value: ${s.value}`),
      ui.DateTimePicker({ label: "Meeting", defaultValue: "2026-03-11T14:30", use24Hour: true }),
      ui.DateTimePicker({ label: "Archive", defaultValue: "2026-03-11T14:30", disabled: true }),
    ),
  );
}
