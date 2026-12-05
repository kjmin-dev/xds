import { el, ui } from "../kit.ts";
const items = [
  { value: "account", label: "Account", completed: true },
  { value: "delivery", label: "Delivery", description: "Choose an address" },
  { value: "payment", label: "Payment", error: "A payment method is required." },
  { value: "review", label: "Review", disabled: true },
];
export const stepsSection = (layout: "horizontal" | "vertical") =>
  ui.Steps({
    label: "Checkout",
    steps: items,
    value: (state) => state.currentStep,
    onChange: (_, value) => ({ currentStep: value }),
    layout,
  });
export const steps = () => [
  el(
    "div",
    { class: "grid gap-6" },
    stepsSection("horizontal"),
    stepsSection("vertical"),
    ui.Steps({
      label: "Completed flow",
      steps: [{ value: "done", label: "Finished", completed: true }],
      value: null,
    }),
  ),
];
