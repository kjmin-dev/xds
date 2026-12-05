import type { Component } from "../components.ts";

export const CheckboxGroupPage: Component = {
  name: "CheckboxGroup",
  slug: "checkbox-group",
  summary: "Independent choices with one legend, help message and error.",
  guidance: [
    "Use a group when several checkboxes answer one question. Use RadioGroup when only one answer may be chosen.",
    "Values are unique and follow the order of options. The app owns validation and any select-all control.",
    "Web groups support controlled values, defaultValues and native form reset. Each selected value is submitted under the same name.",
  ],
  example:
    'import { CheckboxGroup } from "@acme/ui";\n\n<CheckboxGroup\n  label="Updates"\n  options={[{ value: "email", label: "Email" }, { value: "sms", label: "SMS" }]}\n  values={channels}\n  onValuesChange={setChannels}\n  description="Choose your channels."\n/>',
  exampleLanguage: "tsx",
  props: [
    {
      name: "label",
      type: "string",
      description: "Required visible label and accessible name.",
    },
    {
      name: "description",
      type: "string",
      description: "Help under the field, replaced by error.",
    },
    {
      name: "error",
      type: "string",
      description: "An error explaining how to correct the value.",
    },
    {
      name: "disabled",
      type: "boolean",
      description: "Disables every checkbox in the group.",
    },
    {
      name: "options",
      type: "readonly CheckboxOption[]",
      description: "Each option has value, label, optional description and disabled.",
    },
    {
      name: "values",
      type: "readonly string[]",
      description: "Controlled selection; an empty array chooses none.",
    },
    {
      name: "defaultValues",
      type: "readonly string[]",
      description: "Initial uncontrolled selection, restored by form reset.",
    },
    {
      name: "onValuesChange",
      type: "(values: string[]) => void",
      description: "Receives the chosen values in option order.",
    },
    {
      name: "name",
      type: "string",
      description: "Form field name for repeated selected entries.",
    },
  ],
  demo: "web",
  preview: "CheckboxGroup",
};
