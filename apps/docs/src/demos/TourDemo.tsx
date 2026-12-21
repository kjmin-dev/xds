import { Button, Tour } from "@acme/ui";
import { useState } from "react";

const STEPS = [
  {
    id: "tokens",
    title: "Inspect tokens",
    description: "Toggle light, dark, and more-contrast modes.",
  },
  {
    id: "parity",
    title: "Verify parity",
    description: "Every component shares one contract across all clients.",
  },
];

export function TourDemo() {
  const [open, setOpen] = useState(true);
  const [step, setStep] = useState(0);

  return (
    <div style={{ display: "grid", gap: 12, maxWidth: 420 }}>
      {!open && (
        <Button
          size="sm"
          variant="secondary"
          onPress={() => {
            setStep(0);
            setOpen(true);
          }}
        >
          Restart tour
        </Button>
      )}
      <Tour
        open={open}
        steps={STEPS}
        currentStep={step}
        onStepChange={setStep}
        onOpenChange={setOpen}
        onComplete={() => setOpen(false)}
      />
    </div>
  );
}
