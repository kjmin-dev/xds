import type { Component } from "../components.ts";

export const DateTimePickerPage: Component = {
  name: "DateTimePicker",
  slug: "date-time-picker",
  summary: "A combined date and time picker producing ISO `YYYY-MM-DDTHH:MM` values.",
  guidance: [
    "Composes DatePicker and TimePicker under a single label, description, and error.",
    "Use `min`, `max`, and `step` to constrain valid scheduling windows.",
  ],
  example:
    'import { DateTimePicker } from "@acme/ui";\n\n<DateTimePicker\n  label="Publish window"\n  value={value}\n  onValueChange={setValue}\n  description="Scheduled in your local time zone."\n/>',
  exampleLanguage: "tsx",
  props: [
    { name: "label", type: "string", description: "Visible field label." },
    { name: "value", type: "string", description: "Controlled ISO `YYYY-MM-DDTHH:MM` value." },
    { name: "defaultValue", type: "string", description: "Initial uncontrolled value." },
    { name: "min", type: "string", description: "Minimum allowed ISO date-time." },
    { name: "max", type: "string", description: "Maximum allowed ISO date-time." },
    { name: "step", type: "number", description: "Time step in minutes; defaults to 30." },
    { name: "use24Hour", type: "boolean", description: "Formats time in 24-hour clock." },
    { name: "placeholder", type: "string", description: "Placeholder for empty date." },
    { name: "description", type: "string", description: "Helper text shown below the inputs." },
    { name: "error", type: "string", description: "Validation error message." },
    { name: "disabled", type: "boolean", description: "Disables both pickers." },
    {
      name: "clearable",
      type: "boolean",
      description:
        "Shows one control, in the field of the day, that takes the day and the time away.",
    },
    {
      name: "name",
      type: "string",
      description: "Web only. The name it is submitted under with a form, as `YYYY-MM-DDTHH:mm`.",
    },
    { name: "size", type: '"sm" | "md"', description: "Defaults to `md`." },
    {
      name: "onValueChange",
      type: "(value: string) => void",
      description: "Called with the updated ISO date-time string.",
    },
    {
      name: "onClear",
      type: "() => void",
      description:
        "Called when the control of `clearable` is used. A `value` the app keeps is what the app then gives.",
    },
  ],
  demo: "web",
  preview: "DateTimePicker",
};
