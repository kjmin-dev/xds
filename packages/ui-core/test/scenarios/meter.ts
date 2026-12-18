import { builder } from "../../src/preview/model.ts";

const { ui, el, screen } = builder<Record<string, never>>();

export function meter() {
  return screen(
    {},
    el(
      "div",
      {},
      ui.Meter({
        label: "Storage used",
        value: 72,
        min: 0,
        max: 100,
        low: 30,
        high: 80,
        optimum: 20,
        valueLabel: "72%",
      }),
    ),
  );
}
