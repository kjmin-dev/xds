import { builder } from "../../src/preview/model.ts";

const { ui, el, screen } = builder<Record<string, never>>();

export function buttonGroup() {
  return screen(
    {},
    el(
      "div",
      {},
      ui.ButtonGroup(
        { label: "View range", attached: true },
        ui.Button({}, "Day"),
        ui.Button({}, "Week"),
      ),
    ),
  );
}
