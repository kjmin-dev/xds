import { builder } from "../../src/preview/model.ts";

const { ui, el, screen } = builder<Record<string, never>>();

export function statCard() {
  return screen(
    {},
    el(
      "div",
      {},
      ui.StatCard({
        label: "Active users",
        value: "48,290",
        delta: "+12.4%",
        deltaTone: "success",
        description: "Last 30 days",
        sparkline: [32, 39, 45, 48],
      }),
    ),
  );
}
