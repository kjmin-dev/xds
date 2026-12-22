import type { Component } from "../components.ts";

export const FormWizardPage: Component = {
  name: "FormWizard",
  slug: "form-wizard",
  summary:
    "Multi-step guided form shell pairing step progress indicators with validation-gated navigation.",
  guidance: [
    "Use FormWizard to break long workflows into focused steps with clear progress feedback.",
    "Set `canAdvance={false}` while the active step has validation errors so users cannot skip required fields.",
    "Navigation labels fall back to localized `Labels` defaults (`back`, `next`, `complete`) unless overridden.",
    "Mark a step a person may leave empty with `optional`: it says so beside its title.",
  ],
  example: `import { FormWizard, Text } from "@acme/ui";

<FormWizard
  label="Workspace setup"
  steps={[
    { id: "basics", title: "Basics", description: "Name your workspace." },
    { id: "review", title: "Review", description: "Confirm settings." },
  ]}
  currentStep={step}
  onStepChange={setStep}
  onComplete={submit}
>
  <Text>Step {step + 1} content</Text>
</FormWizard>`,
  exampleLanguage: "tsx",
  props: [
    { name: "label", type: "string", description: "Required. Accessible name for the wizard." },
    {
      name: "steps",
      type: "FormWizardStep[]",
      description:
        "Required. The steps in order: `id`, `title`, and optionally `description` and `optional`.",
    },
    {
      name: "currentStep",
      type: "number",
      description: "Required. Zero-based index of the active step.",
    },
    {
      name: "canAdvance",
      type: "boolean",
      description: "Whether the Next or Complete action is enabled. Defaults to `true`.",
    },
    {
      name: "previousLabel",
      type: "string",
      description: "Overrides the previous step button label.",
    },
    { name: "nextLabel", type: "string", description: "Overrides the next step button label." },
    {
      name: "completeLabel",
      type: "string",
      description: "Overrides the final completion button label.",
    },
    {
      name: "summary",
      type: "string",
      description: "Optional status summary shown above the footer actions.",
    },
    { name: "children", type: "ReactNode", description: "Form fields for the active step." },
    {
      name: "onStepChange",
      type: "(step: number) => void",
      description: "Called when navigating between steps.",
    },
    {
      name: "onComplete",
      type: "() => void",
      description: "Called when completing the final step.",
    },
  ],
  demo: "web",
  preview: "FormWizard",
};
