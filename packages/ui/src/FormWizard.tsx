import {
  clampWizardStep,
  classes,
  FORM_WIZARD_PARTS,
  type FormWizardBaseProps,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import type { ReactNode } from "react";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";

export type { FormWizardStep } from "@acme/ui-core";

export type FormWizardProps = FormWizardBaseProps &
  RootProps & {
    children?: ReactNode;
    onStepChange?: (step: number) => void;
    onComplete?: () => void;
  };

/** Multi-step form container pairing step indicators with validation-gated navigation. */
export function FormWizard(props: FormWizardProps) {
  const labels = useLabels();
  const {
    label,
    steps,
    currentStep,
    canAdvance = true,
    previousLabel,
    nextLabel,
    completeLabel,
    summary,
    children,
    onStepChange,
    onComplete,
    className,
    style,
  } = props;

  const safeStep = clampWizardStep(currentStep, steps.length);
  const activeStep = steps[safeStep];
  const isFirst = safeStep <= 0;
  const isLast = steps.length === 0 || safeStep >= steps.length - 1;
  const resolvedPrevious = previousLabel ?? labels.back;
  const resolvedNext = nextLabel ?? "Next";
  const resolvedComplete = completeLabel ?? labels.complete;

  return (
    <div
      {...rootAttributes(props)}
      role="region"
      aria-label={label}
      className={classes(rootPart("FormWizard"), className)}
      style={style}
    >
      <div className={FORM_WIZARD_PARTS.header}>
        {steps.length > 0 && (
          <p className={FORM_WIZARD_PARTS.progress} role="status">
            Step {safeStep + 1} of {steps.length}
          </p>
        )}
        <ol className={FORM_WIZARD_PARTS.steps}>
          {steps.map((step, index) => {
            const status =
              index < safeStep ? "complete" : index === safeStep ? "current" : "upcoming";
            return (
              <li
                key={step.id}
                className={FORM_WIZARD_PARTS.step}
                aria-current={index === safeStep ? "step" : undefined}
                data-status={status}
              >
                <span className={FORM_WIZARD_PARTS.stepIndex}>{index + 1}</span>
                <span className={FORM_WIZARD_PARTS.stepTitle}>{step.title}</span>
              </li>
            );
          })}
        </ol>
      </div>
      <div className={FORM_WIZARD_PARTS.body}>
        {activeStep && <h3 className={FORM_WIZARD_PARTS.heading}>{activeStep.title}</h3>}
        {activeStep?.description && (
          <p className={FORM_WIZARD_PARTS.description}>{activeStep.description}</p>
        )}
        {children && <div className={FORM_WIZARD_PARTS.content}>{children}</div>}
        {summary && <p className={FORM_WIZARD_PARTS.summary}>{summary}</p>}
      </div>
      <div className={FORM_WIZARD_PARTS.footer}>
        <button
          type="button"
          className={FORM_WIZARD_PARTS.previous}
          disabled={isFirst}
          onClick={() => onStepChange?.(safeStep - 1)}
        >
          {resolvedPrevious}
        </button>
        {isLast ? (
          <button
            type="button"
            className={FORM_WIZARD_PARTS.complete}
            disabled={!canAdvance}
            onClick={() => onComplete?.()}
          >
            {resolvedComplete}
          </button>
        ) : (
          <button
            type="button"
            className={FORM_WIZARD_PARTS.next}
            disabled={!canAdvance}
            onClick={() => onStepChange?.(safeStep + 1)}
          >
            {resolvedNext}
          </button>
        )}
      </div>
    </div>
  );
}
