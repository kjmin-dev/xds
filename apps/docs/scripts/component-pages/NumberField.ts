import type { Component } from "../components.ts";

export const NumberFieldPage: Component = {
  name: "NumberField",
  slug: "number-field",
  summary: "A nullable numeric input with bounded decimal stepping.",
  guidance: [
    "Use for quantities and numeric settings. Use a TextField for identifiers such as postal codes, whose leading zeroes are meaningful.",
    "The public value is a number or null. Incomplete text such as a minus sign stays in the editor until the edit is committed. Clearing the field preserves null.",
    "Increment/decrement and arrow keys on the web stay inside min/max. A commit normalizes the displayed value; onCommit reports a new settled value.",
    "locale defaults to en-US so server and client formatting agree. A2UI clears a numeric binding as a missing value, which the field displays as empty.",
  ],
  example:
    'import { NumberField } from "@acme/ui";\n\n<NumberField label="Quantity" value={quantity} onChange={setQuantity}\n  min={0} max={10} step={0.5} onCommit={saveQuantity} />',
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
      description: "Prevents editing and stepping.",
    },
    {
      name: "value",
      type: "number | null",
      description: "Controlled numeric value; null is empty.",
    },
    {
      name: "defaultValue",
      type: "number | null",
      description: "Initial uncontrolled value; defaults to null.",
    },
    {
      name: "min",
      type: "number",
      description: "Optional finite inclusive lower bound (no greater than `max`).",
    },
    {
      name: "max",
      type: "number",
      description: "Optional finite inclusive upper bound (no less than `min`).",
    },
    {
      name: "step",
      type: "number",
      description: "Positive finite step; defaults to 1.",
    },
    {
      name: "locale",
      type: "string",
      description: "Locale used for numeric input and formatting; defaults to en-US.",
    },
    {
      name: "onChange",
      type: "(value: number | null) => void",
      description: "Reports numeric edits, including clearing.",
    },
    {
      name: "onCommit",
      type: "(value: number | null) => void",
      description: "Reports a changed settled value after blur, Enter or stepping.",
    },
    {
      name: "incrementLabel",
      type: "string",
      description: "Overrides `Labels.increment` on the step-up button.",
    },
    {
      name: "decrementLabel",
      type: "string",
      description: "Overrides `Labels.decrement` on the step-down button.",
    },
    {
      name: "name",
      type: "string",
      description: "Submits a canonical number rather than the localized text.",
    },
  ],
  demo: "web",
  preview: "NumberField",
};
