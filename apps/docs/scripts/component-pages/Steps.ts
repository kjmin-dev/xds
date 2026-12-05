import type { Component } from "../components.ts";

export const StepsPage: Component = {
  name: "Steps",
  slug: "steps",
  summary: "An ordered flow with explicit current, completed and error states.",
  guidance: [
    "The app owns progress and validation. A step is completed only when its completed flag says so, irrespective of the current position.",
    "An onChange handler makes step labels navigable. Treat it as a request and update value only when navigation is accepted. Disabled destinations cannot be chosen.",
    "Without a handler the list is read-only. Set value to null when there is no active step, including after the flow is complete.",
    "Horizontal steps wrap on narrow web layouts; SwiftUI scrolls the horizontal row. Vertical steps remain readable with long labels and descriptions.",
  ],
  example:
    'import { Steps } from "@acme/ui";\n\n<Steps label="Checkout" value={step} onChange={requestStep}\n  steps={[\n    { value: "account", label: "Account", completed: true },\n    { value: "delivery", label: "Delivery", error: addressError },\n    { value: "payment", label: "Payment", disabled: !addressValid },\n  ]}\n/>',
  exampleLanguage: "tsx",
  props: [
    {
      name: "label",
      type: "string",
      description: "Required visible label and accessible name.",
    },
    {
      name: "steps",
      type: "readonly StepItem[]",
      description:
        "Unique value and label per step; optional description, completed, disabled and error.",
    },
    {
      name: "value",
      type: "string | null",
      description: "Required current step identifier, or null. Must refer to an existing step.",
    },
    {
      name: "layout",
      type: '"horizontal" | "vertical"',
      description: "Defaults to horizontal, or the nearest Defaults provider.",
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "Requests an eligible destination; does not mark any step complete.",
    },
    {
      name: "completedLabel",
      type: "string",
      description: "Visible completion status; overrides Labels.stepCompleted.",
    },
  ],
  demo: "web",
  preview: "Steps",
};
