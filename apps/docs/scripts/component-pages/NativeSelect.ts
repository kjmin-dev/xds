import type { Component } from "../components.ts";

export const NativeSelectPage: Component = {
  name: "NativeSelect",
  slug: "native-select",
  summary: "Lightweight platform-native single-option picker backed by the OS select control.",
  guidance: [
    "Use NativeSelect when you want built-in OS picker ergonomics, minimal footprint, and native form behavior.",
    "For searchable lists, multi-select, or custom rich option rendering, use `Select` or `Combobox` instead.",
  ],
  example: `import { NativeSelect } from "@acme/ui";

<NativeSelect
  label="Region"
  value={region}
  options={[
    { value: "kr", label: "Seoul" },
    { value: "jp", label: "Tokyo" },
    { value: "us", label: "Oregon" },
  ]}
  onChange={setRegion}
/>`,
  exampleLanguage: "tsx",
  props: [
    {
      name: "label",
      type: "string",
      description: "Required. Visible label associated with the select control.",
    },
    { name: "options", type: "NativeSelectOption[]", description: "Required. Available options." },
    {
      name: "value",
      type: "string",
      description: "The selected option. Without it the select keeps its own.",
    },
    {
      name: "placeholder",
      type: "string",
      description: "Placeholder option shown when no value is selected.",
    },
    {
      name: "size",
      type: '"sm" | "md" | "lg"',
      description: 'Control height. Defaults to `"md"`.',
    },
    { name: "disabled", type: "boolean", description: "Disables interaction." },
    {
      name: "name",
      type: "string",
      description: "Web only. The name it is submitted under with a form.",
    },
    { name: "error", type: "string", description: "Validation error message." },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "Called when the selected value changes.",
    },
  ],
  demo: "web",
  preview: "NativeSelect",
};
