import { builder } from "../../src/preview/model.ts";
const options = [
  { value: "a", label: "Alpha", description: "First channel" },
  { value: "b", label: "Beta" },
  { value: "c", label: "Locked channel", disabled: true },
];
export function checkboxGroup() {
  const { ui, el, screen } = builder<{ values: string[] }>();
  return screen({ values: [] }, [
    el(
      "form",
      { id: "choices-form" },
      ui.CheckboxGroup({
        label: "Channels",
        options,
        values: (state) => state.values,
        onValuesChange: (_, values) => ({ values }),
        name: "channels",
        description: "Choose channels",
        error: (state) => (state.values.length ? undefined : "Choose at least one channel"),
      }),
      ui.CheckboxGroup({
        label: "Own channels",
        options: [{ value: "x", label: "Extra" }],
        defaultValues: ["x"],
      }),
      ui.Button({ type: "reset" }, "Reset"),
    ),
    ui.CheckboxGroup({
      label: "Fixed channels",
      options: [{ value: "fixed", label: "Fixed" }],
      values: [],
    }),
    el("output", { "aria-label": "Selected channels" }, (state) => state.values.join(",")),
  ]);
}
