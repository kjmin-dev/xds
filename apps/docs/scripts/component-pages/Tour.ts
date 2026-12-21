import type { Component } from "../components.ts";

export const TourPage: Component = {
  name: "Tour",
  slug: "tour",
  summary: "Guided onboarding coachmark sequence stepping users through key workflows.",
  guidance: [
    "Keep tours short (two to five steps) and always allow users to skip or dismiss at any time.",
    "Action labels fall back to `Labels.skip`, `Labels.back`, `Labels.nextPage`, and `Labels.finish`.",
  ],
  example: `import { Tour } from "@acme/ui";

<Tour
  open={open}
  steps={[
    { id: "tokens", title: "Inspect tokens", description: "Toggle light, dark, and contrast modes." },
    { id: "parity", title: "Verify parity", description: "Every client shares one contract." },
  ]}
  currentStep={step}
  onStepChange={setStep}
  onOpenChange={setOpen}
  onComplete={() => setOpen(false)}
/>`,
  exampleLanguage: "tsx",
  props: [
    {
      name: "open",
      type: "boolean",
      description: "Required. Whether the tour coachmark is visible.",
    },
    { name: "steps", type: "TourStep[]", description: "Required. Ordered walkthrough steps." },
    {
      name: "currentStep",
      type: "number",
      description: "Zero-based index of the active step. Defaults to `0`.",
    },
    { name: "skipLabel", type: "string", description: "Overrides the skip button label." },
    {
      name: "previousLabel",
      type: "string",
      description: "Overrides the previous step button label.",
    },
    { name: "nextLabel", type: "string", description: "Overrides the next step button label." },
    {
      name: "finishLabel",
      type: "string",
      description: "Overrides the final finish button label.",
    },
    {
      name: "onStepChange",
      type: "(step: number) => void",
      description: "Called when navigating between steps.",
    },
    {
      name: "onOpenChange",
      type: "(open: boolean) => void",
      description: "Called when the tour opens or closes.",
    },
    {
      name: "onComplete",
      type: "() => void",
      description: "Called when finishing the final step.",
    },
  ],
  demo: "web",
  preview: "Layout & Modality",
};
