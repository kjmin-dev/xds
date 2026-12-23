import { FormWizard, Text } from "@acme/ui";
import { useState } from "react";

const STEPS = [
  { id: "basics", title: "Basics", description: "Choose a workspace name." },
  {
    id: "targets",
    title: "Targets",
    description: "Select web and native clients.",
    optional: true,
  },
  { id: "review", title: "Review", description: "Confirm and scaffold." },
];

export function FormWizardDemo() {
  const [step, setStep] = useState(0);
  const [completed, setCompleted] = useState(false);

  return (
    <div style={{ maxWidth: 480 }}>
      <FormWizard
        label="Workspace setup"
        steps={STEPS}
        currentStep={step}
        summary={completed ? "Setup complete." : undefined}
        onStepChange={(next) => {
          setCompleted(false);
          setStep(next);
        }}
        onComplete={() => setCompleted(true)}
      >
        <Text tone="secondary">Configure options for {STEPS[step]?.title}.</Text>
      </FormWizard>
    </div>
  );
}
