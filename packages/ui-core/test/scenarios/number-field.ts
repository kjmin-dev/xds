import { builder } from "../../src/preview/model.ts";
export function numberField() {
  const { ui, el, bind, screen } = builder<{ value: number | null; committed: string }>();
  return screen({ value: 0.1, committed: "" }, [
    el(
      "form",
      { id: "number-form" },
      ui.NumberField({
        label: "Quantity",
        ...bind("value"),
        min: -2,
        max: 3,
        step: 0.1,
        name: "quantity",
        onCommit: (_, value) => ({ committed: String(value) }),
      }),
      ui.NumberField({ label: "Own quantity", defaultValue: 2 }),
      ui.Button({ type: "reset" }, "Reset"),
    ),
    ui.NumberField({ label: "German quantity", defaultValue: 1.5, step: 0.1, locale: "de-DE" }),
    ui.NumberField({ label: "Fixed quantity", value: 5 }),
    el("output", { "aria-label": "Committed" }, (state) => state.committed),
    el("output", { "aria-label": "Numeric value" }, (state) => String(state.value)),
  ]);
}
