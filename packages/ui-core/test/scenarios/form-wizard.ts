import type { FormWizardStep } from "../../src/form-wizard.ts";
import { builder, type Screen } from "../../src/preview/model.ts";

const STEPS: readonly FormWizardStep[] = [
  { id: "basics", title: "Basics" },
  { id: "team", title: "Team", optional: true },
  { id: "confirm", title: "Confirm" },
];

export function formWizard(): Screen {
  const { ui, el, screen } = builder<{ step: number; done: boolean }>();
  const wizard = (label: string) =>
    ui.FormWizard(
      {
        label,
        steps: STEPS,
        currentStep: (state) => state.step,
        onStepChange: (_, step) => ({ step }),
        onComplete: () => ({ done: true }),
      },
      "Fields",
    );
  return screen({ step: 0, done: false }, [
    wizard("Setup"),
    ui.Labels({ locale: "ko" }, wizard("Korean setup")),
    ui.FormWizard({ label: "Blocked", steps: STEPS, currentStep: 0, canAdvance: false }),
    el("output", { "aria-label": "Done" }, (state) => String(state.done)),
  ]);
}
