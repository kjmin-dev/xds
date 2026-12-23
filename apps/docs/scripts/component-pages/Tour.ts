import type { Component } from "../components.ts";

export const TourPage: Component = {
  name: "Tour",
  slug: "tour",
  summary:
    "A walk through a screen, a step at a time, that dims the page but for the element a step is about.",
  guidance: [
    "Keep tours short (two to five steps) and always allow users to skip or dismiss at any time.",
    "Give a step the `id` of an element as its `target`: the tour scrolls it into view, lights it and puts the card beside it. A step without one, or whose element is not on the page, is in the middle of the window.",
    "The card is a modal dialog that takes the focus with each step. Escape and Skip end the tour, and a press on the page does not.",
    "Action labels fall back to `Labels.skip`, `Labels.back`, `Labels.next`, and `Labels.finish`.",
  ],
  example: `import { Tour } from "@acme/ui";

<Tour
  open={open}
  steps={[
    { id: "search", title: "Find anything", description: "Search every report.", target: "search" },
    { id: "ready", title: "That is all", description: "Start with a report of your own." },
  ]}
  currentStep={step}
  onStepChange={setStep}
  onOpenChange={setOpen}
  onComplete={rememberTourSeen}
/>`,
  exampleLanguage: "tsx",
  props: [
    {
      name: "open",
      type: "boolean",
      description: "Required. Whether the tour is open.",
    },
    {
      name: "steps",
      type: "TourStep[]",
      description:
        "Required. The steps in order: `id`, `title`, `description`, and optionally `target`.",
    },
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
      description: "Called with false as the tour is skipped or finished. Set `open` in it.",
    },
    {
      name: "onComplete",
      type: "() => void",
      description: "Called as the last step is finished, before `onOpenChange`.",
    },
  ],
  demo: "web",
  preview: "Tour",
};
