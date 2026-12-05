import type { Component } from "../components.ts";

export const ToggleGroupPage: Component = {
  name: "ToggleGroup",
  slug: "toggle-group",
  summary: "A group of related toggle buttons with roving focus, for toolbars and view toggles.",
  guidance: [
    "Use ToggleGroup for formatting toolbars (Bold, Italic, Underline), icon-only alignment/view toggles, or mutually exclusive toggles where deselecting all items is valid. Use SegmentedControl when exactly one view must always remain active.",
    "Provide a clear group label naming the toolbar for assistive technology, and always provide each option's label even when iconOnly is set.",
    "Selected items combine tinted fill and accent border so state never relies on color alone. Arrow keys, Home, and End move roving focus across enabled items.",
  ],
  example: `import { ToggleGroup } from "@acme/ui";

<ToggleGroup
  label="Text formatting"
  multiple
  options={[
    { value: "bold", label: "Bold" },
    { value: "italic", label: "Italic" },
    { value: "underline", label: "Underline" },
  ]}
  values={formatting}
  onValuesChange={setFormatting}
/>`,
  exampleLanguage: "tsx",
  props: [
    { name: "label", type: "string", description: "Required accessible name of the group." },
    {
      name: "options",
      type: "readonly ToggleGroupOption[]",
      description: "Toggle buttons with value, label, optional icon, iconOnly, and disabled.",
    },
    { name: "values", type: "readonly string[]", description: "Controlled active option values." },
    {
      name: "defaultValues",
      type: "readonly string[]",
      description: "Initial values for an uncontrolled web toggle group.",
    },
    {
      name: "onValuesChange",
      type: "(values: string[]) => void",
      description: "Called with active values ordered to match options.",
    },
    {
      name: "multiple",
      type: "boolean",
      description: "Allows pressing more than one button at once. Defaults to false.",
    },
    {
      name: "size",
      type: '"sm" | "md" | "lg"',
      description: "Control height. Defaults to `md` or `Defaults`.",
    },
    { name: "disabled", type: "boolean", description: "Disables every button in the group." },
    {
      name: "name",
      type: "string",
      description: "HTML form field name for repeated hidden inputs.",
    },
  ],
  demo: "web",
  preview: "ToggleGroup",
};
