import { FormWizard } from "@acme/ui";
import { children, items, send, type View } from "./helpers.tsx";

export const view: View<"FormWizard"> = ({ props, buildChild }) => (
  <FormWizard
    label={props.label ?? ""}
    steps={items(props.steps).map((step, index) => ({
      id: step.id ?? String(index),
      title: step.title ?? "",
      description: step.description,
      optional: step.optional,
    }))}
    currentStep={props.currentStep ?? 0}
    canAdvance={props.canAdvance}
    previousLabel={props.previousLabel}
    nextLabel={props.nextLabel}
    completeLabel={props.completeLabel}
    summary={props.summary}
    onStepChange={(step) => {
      props.setCurrentStep(step);
      void props.onStepChange?.();
    }}
    onComplete={send(props.onComplete)}
  >
    {children(buildChild, props.children)}
  </FormWizard>
);
