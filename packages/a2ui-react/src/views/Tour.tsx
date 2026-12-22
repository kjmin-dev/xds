import { Tour } from "@acme/ui";
import { items, send, type View } from "./helpers.tsx";

export const view: View<"Tour"> = ({ props }) => (
  <Tour
    open={props.open ?? false}
    steps={items(props.steps).map((step, index) => ({
      id: step.id ?? String(index),
      title: step.title ?? "",
      description: step.description ?? "",
    }))}
    currentStep={props.currentStep}
    skipLabel={props.skipLabel}
    previousLabel={props.previousLabel}
    nextLabel={props.nextLabel}
    finishLabel={props.finishLabel}
    onStepChange={(next) => {
      props.setCurrentStep(next);
      void props.onStepChange?.();
    }}
    onOpenChange={(next) => {
      props.setOpen(next);
      void props.onOpenChange?.();
    }}
    onComplete={send(props.onComplete)}
  />
);
