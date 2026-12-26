import { builder } from "../../src/preview/model.ts";

type State = { date: string };
const { ui, el, screen } = builder<State>();

export function calendar() {
  return screen(
    { date: "2026-03-10" },
    el(
      "div",
      {},
      ui.Calendar({
        label: "Event date",
        value: (s) => s.date,
        min: "2026-03-05",
        max: "2026-03-25",
        locale: "en-US",
        onChange: (_, value) => ({ date: value }),
      }),
      ui.Text({}, (s) => `Chosen: ${s.date}`),
    ),
  );
}

/** A calendar of several months, whose day the app sets too. */
export function calendarMonths() {
  const { ui, el, screen } = builder<State>();
  return screen(
    { date: "2026-03-10" },
    el(
      "div",
      {},
      ui.Button({ onPress: () => ({ date: "2026-05-12" }) }, "Set to May 12"),
      ui.Button({ onPress: () => ({ date: "2026-03-10" }) }, "Set to March 10"),
      ui.Calendar({
        label: "Event date",
        value: (s) => s.date,
        min: "2026-03-05",
        max: "2026-05-20",
        locale: "en-US",
        onChange: (_, value) => ({ date: value }),
      }),
      ui.Text({}, (s) => `Chosen: ${s.date}`),
    ),
  );
}
