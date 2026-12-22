import type { Component } from "../components.ts";

export const WheelPickerPage: Component = {
  name: "WheelPicker",
  slug: "wheel-picker",
  summary: "Touch-native drum wheel picker for choosing a single value from a short ordered list.",
  guidance: [
    "Use WheelPicker on touch devices for compact value selection such as times, durations, or recurring intervals.",
    "Always provide a visible `label` and keep option labels concise so they fit cleanly on one line.",
  ],
  example: `import { WheelPicker } from "@acme/ui-native";

<WheelPicker
  label="Reminder time"
  value={time}
  options={[
    { value: "09:00", label: "9:00 AM" },
    { value: "10:00", label: "10:00 AM" },
    { value: "11:00", label: "11:00 AM" },
  ]}
  onChange={setTime}
/>`,
  exampleLanguage: "tsx",
  props: [
    { name: "label", type: "string", description: "Required. Visible and accessible label." },
    {
      name: "options",
      type: "WheelOption[]",
      description: "Required. Ordered options in the wheel.",
    },
    { name: "value", type: "string", description: "Required. Currently selected option value." },
    { name: "disabled", type: "boolean", description: "Disables wheel interaction." },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "Called when the selected option changes.",
    },
  ],
  demo: "native",
};
