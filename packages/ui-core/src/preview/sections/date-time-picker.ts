import { el, ui } from "../kit.ts";

export const dateTimePicker = () => [
  el(
    "div",
    { class: "flex flex-col gap-3 max-w-md" },
    ui.DateTimePicker({
      label: "Publish window",
      value: (s) => s.scheduleAt,
      description: "Scheduled in your local time zone.",
      onValueChange: (_, value) => ({ scheduleAt: value }),
      clearable: true,
      onClear: () => ({ scheduleAt: "" }),
    }),
  ),
];
