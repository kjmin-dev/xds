import { FormWizard, Text } from "@acme/ui-native";
import { useState } from "react";
import { Section } from "./Section.tsx";

export function FormWizardSection() {
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  return (
    <Section title="FormWizard">
      <FormWizard
        label="Project setup"
        currentStep={step}
        onStepChange={setStep}
        onComplete={() => setDone(true)}
        steps={[
          { id: "basics", title: "Basics", description: "Choose a workspace name and theme." },
          {
            id: "targets",
            title: "Targets",
            description: "Add native platforms, or leave it for later.",
            optional: true,
          },
          { id: "review", title: "Review", description: "Confirm settings and scaffold." },
        ]}
        summary={step === 2 ? "Ready to generate 3 targets." : undefined}
      >
        <Text tone="secondary">{done ? "Set up." : "The fields of the step go here."}</Text>
      </FormWizard>
    </Section>
  );
}
