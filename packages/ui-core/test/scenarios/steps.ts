import { builder } from "../../src/preview/model.ts";
const items = [
  { value: "a", label: "Account", completed: true },
  { value: "b", label: "Delivery", error: "Choose an address" },
  { value: "c", label: "Payment", disabled: true },
];
export function steps() {
  const { ui, screen } = builder<{ current: string | null }>();
  return screen({ current: "b" }, [
    ui.Steps({
      label: "Checkout",
      steps: items,
      value: (state) => state.current,
      onChange: (_, value) => ({ current: value }),
    }),
    ui.Steps({ label: "Read only", steps: items, value: "b", layout: "vertical" }),
  ]);
}
