import { builder } from "../../src/preview/model.ts";

const { ui, el, screen } = builder<Record<string, never>>();

export function sparkline() {
  return screen(
    {},
    el(
      "div",
      {},
      ui.Sparkline({ data: [10, 20, 15, 30], label: "Weekly signups", variant: "line" }),
      ui.Sparkline({ data: [5, 12, 8, 16], label: "Weekly bars", variant: "bar", tone: "success" }),
    ),
  );
}
