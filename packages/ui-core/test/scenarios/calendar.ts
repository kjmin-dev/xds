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
