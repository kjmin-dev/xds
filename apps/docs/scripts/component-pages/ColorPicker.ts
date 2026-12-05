import type { Component } from "../components.ts";
export const ColorPickerPage: Component = {
  name: "ColorPicker",
  slug: "color-picker",
  summary: "Choose an opaque sRGB color.",
  guidance: [
    "Use the color area and hue control, choose a swatch, or enter a hex value. Three-digit colors expand to six digits. Invalid drafts restore the current color.",
  ],
  example:
    'import {ColorPicker} from "@acme/ui";\n\n<ColorPicker label="Accent color" defaultValue="#3366CC" swatches={["#3366CC","#EB6500","#FFF","#000"]} />',
  exampleLanguage: "tsx",
  props: [
    {
      name: "label",
      type: "string",
      description: "Names the field and its surface.",
    },
    {
      name: "value",
      type: "string",
      description: "Controlled sRGB color.",
    },
    {
      name: "defaultValue",
      type: "string",
      description: "Initial web color, restored on form reset.",
    },
    {
      name: "swatches",
      type: "string[]",
      description: "Named by their hex values. Invalid colors are skipped.",
    },
    {
      name: "description",
      type: "string",
      description: "Help text for the field.",
    },
    {
      name: "error",
      type: "string",
      description: "Validation message.",
    },
    {
      name: "disabled",
      type: "boolean",
      description: "Disables editing and web form submission.",
    },
    {
      name: "name",
      type: "string",
      description: "Web form field name.",
    },
    {
      name: "onChange",
      type: "(hex: string) => void",
      description: "Receives live uppercase six-digit colors.",
    },
    {
      name: "onCommit",
      type: "(hex: string) => void",
      description: "Receives a completed edit or selection.",
    },
  ],
  demo: "web",
  preview: "ColorPicker",
};
