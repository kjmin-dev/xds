import { el, ui } from "../kit.ts";

export const meter = () => [
  el(
    "div",
    { class: "flex flex-col gap-3 max-w-sm" },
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
    ui.Meter({
      label: "Memory pressure",
      value: 92,
      min: 0,
      max: 100,
      low: 40,
      high: 80,
      optimum: 20,
      valueLabel: "92%",
    }),
  ),
];
