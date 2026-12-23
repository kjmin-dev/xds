import type { FormWizardStep } from "../../form-wizard.ts";
import { bind, el, show, ui } from "../kit.ts";

const STEPS: readonly FormWizardStep[] = [
  { id: "account", title: "Account", description: "Name the workspace." },
  { id: "team", title: "Team", description: "Invite the people you work with.", optional: true },
  { id: "review", title: "Review", description: "Check the settings before the launch." },
];

// The first step cannot be left with the name empty.
export const formWizard = () => [
  el(
    "div",
    { class: "max-w-2xl" },
    ui.FormWizard(
      {
        label: "Workspace setup",
        steps: STEPS,
        currentStep: ({ wizardStep }) => wizardStep,
        canAdvance: ({ wizardStep, wizardName }) => wizardStep > 0 || wizardName.trim() !== "",
        summary: "Every setting can be changed later.",
        onStepChange: (_, wizardStep) => ({ wizardStep }),
        onComplete: () => ({ wizardStep: 0 }),
      },
      show(
        ({ wizardStep }) => wizardStep === 0,
        ui.TextField({ label: "Workspace name", ...bind("wizardName") }),
        ui.Text({ variant: "body" }, "Nothing more to fill in here."),
      ),
    ),
  ),
];
