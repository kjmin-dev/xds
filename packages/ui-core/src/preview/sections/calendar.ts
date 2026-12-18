import { bind, el, ui } from "../kit.ts";

export const calendar = () => [
  el(
    "div",
    { class: "flex flex-col gap-2 items-start" },
    ui.Calendar({
      label: "Schedule date",
      ...bind("calendarDate"),
    }),
  ),
];
