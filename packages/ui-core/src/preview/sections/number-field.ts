import { bind, el, ui } from "../kit.ts";
export const numberField = () => [
  el(
    "div",
    { class: "grid gap-6 sm:grid-cols-3" },
    ui.NumberField({
      label: "Quantity",
      ...bind("numberValue"),
      min: 0,
      max: 10,
      step: 0.5,
      description: "Up to ten, in half steps.",
    }),
    ui.NumberField({
      label: "Adjustment",
      defaultValue: -1.5,
      step: 0.1,
      locale: "de-DE",
      error: "Review this adjustment.",
    }),
    ui.NumberField({ label: "Locked quantity", value: 3, disabled: true }),
  ),
];
