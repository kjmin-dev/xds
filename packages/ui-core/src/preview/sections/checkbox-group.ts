import { el, ui } from "../kit.ts";
const options = [
  { value: "email", label: "Email", description: "A weekly summary" },
  { value: "sms", label: "SMS" },
  { value: "push", label: "Push notifications", disabled: true },
];
export const checkboxGroup = () => [
  el(
    "div",
    { class: "grid gap-6 sm:grid-cols-3" },
    ui.CheckboxGroup({
      label: "Updates",
      options,
      values: (state) => state.checkboxValues,
      onValuesChange: (_, values) => ({ checkboxValues: values }),
      description: "Choose how we contact you.",
    }),
    ui.CheckboxGroup({
      label: "Required choices",
      options,
      values: [],
      error: "Choose at least one option.",
    }),
    ui.CheckboxGroup({ label: "Managed choices", options, values: ["email"], disabled: true }),
  ),
];
