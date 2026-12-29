import { bind, el, ui } from "../kit.ts";

/** Saturday or Sunday. */
const isWeekend = (_: unknown, day: string) => new Date(`${day}T12:00:00Z`).getUTCDay() % 6 === 0;

export const calendar = () => [
  el(
    "div",
    { class: "flex flex-col gap-2 items-start" },
    ui.Calendar({
      label: "Schedule date",
      ...bind("calendarDate"),
      isDateUnavailable: isWeekend,
    }),
  ),
];
