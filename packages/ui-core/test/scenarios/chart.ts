import { builder } from "../../src/preview/model.ts";

const { ui, el, screen } = builder<Record<string, never>>();

export function chart() {
  return screen(
    {},
    el(
      "div",
      {},
      ui.Chart({
        label: "Revenue trend",
        variant: "line",
        series: [{ id: "rev", label: "Revenue", data: [10, 25, 20, 40] }],
        categories: ["Q1", "Q2", "Q3", "Q4"],
      }),
      ui.Chart({
        label: "Platform share",
        variant: "donut",
        series: [{ id: "share", label: "Share", data: [60, 40] }],
        categories: ["Web", "Native"],
      }),
    ),
  );
}
