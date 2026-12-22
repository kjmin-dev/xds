import { Button, Card, Tour } from "@acme/ui";
import { useState } from "react";

const STEPS = [
  {
    id: "tokens",
    title: "Start with the tokens",
    description: "Every color, space and type style comes from here.",
    target: "tour-demo-tokens",
  },
  {
    id: "contract",
    title: "Then the contract",
    description: "It names what a component takes, the same on every client.",
    target: "tour-demo-contract",
  },
  {
    id: "ready",
    title: "That is all",
    description: "A step without a target is in the middle.",
  },
];

export function TourDemo() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  return (
    // The tour is over the frame, so the frame has to be tall enough for a card and its target.
    <div className="flex min-h-96 w-full flex-col items-start gap-4">
      <Button
        onPress={() => {
          setStep(0);
          setOpen(true);
        }}
      >
        Start the tour
      </Button>
      <div className="grid w-full grid-cols-2 gap-4">
        <Card id="tour-demo-tokens" title="Tokens" description="Color, space and type" />
        <Card id="tour-demo-contract" title="Contract" description="Props and labels" />
      </div>
      <Tour
        open={open}
        steps={STEPS}
        currentStep={step}
        onStepChange={setStep}
        onOpenChange={setOpen}
      />
    </div>
  );
}
