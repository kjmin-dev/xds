import { builder } from "../../src/preview/model.ts";

type State = { value: string; reminder: string | undefined };
const { ui, el, screen } = builder<State>();

/**
 * One held to a few days, one on a 24-hour clock, two that can be cleared, of which one keeps its
 * own value and the other is empty at first and kept by the app, and one disabled.
 */
export function dateTimePicker() {
  return screen(
    { value: "2026-03-11T14:30", reminder: undefined },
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
      ui.DateTimePicker({
        label: "Deadline",
        name: "deadline",
        placeholder: "No day",
        defaultValue: "2026-03-11T14:30",
        clearable: true,
      }),
      ui.DateTimePicker({
        label: "Reminder",
        name: "reminder",
        placeholder: "No day",
        value: (s) => s.reminder,
        clearable: true,
        onValueChange: (_, reminder) => ({ reminder }),
        onClear: () => ({ reminder: undefined }),
      }),
      ui.DateTimePicker({
        label: "Archive",
        defaultValue: "2026-03-11T14:30",
        disabled: true,
        clearable: true,
      }),
    ),
  );
}
