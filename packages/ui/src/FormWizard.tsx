import {
  buttonClass,
  clampWizardStep,
  classes,
  countLabel,
  FORM_WIZARD_PARTS,
  type FormWizardBaseProps,
  keepWizardFocus,
  rootAttributes,
  rootPart,
  wizardStepStatus,
} from "@acme/ui-core";
import { type ReactNode, useRef } from "react";
import { Button } from "./Button.tsx";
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
  const root = useRef<HTMLDivElement>(null);
  const current = clampWizardStep(currentStep, steps.length);
  const active = steps[current];
  const last = current >= steps.length - 1;

  return (
    <div
      {...rootAttributes(props)}
      ref={root}
      role="region"
      aria-label={label}
      className={classes(rootPart("FormWizard"), className)}
      style={style}
    >
      <div className={FORM_WIZARD_PARTS.header}>
        {steps.length > 0 && (
          <p className={FORM_WIZARD_PARTS.progress} role="status">
            {countLabel(labels.stepProgress, current, steps.length)}
          </p>
        )}
        <ol className={FORM_WIZARD_PARTS.steps}>
          {steps.map((step, index) => (
            <li
              key={step.id}
              className={FORM_WIZARD_PARTS.step}
              aria-current={index === current ? "step" : undefined}
              data-status={wizardStepStatus(index, current)}
            >
              <span className={FORM_WIZARD_PARTS.stepIndex}>{index + 1}</span>
              <span className={FORM_WIZARD_PARTS.stepTitle}>{step.title}</span>
              {step.optional && (
                <span className={FORM_WIZARD_PARTS.optional}>{labels.optional}</span>
              )}
            </li>
          ))}
        </ol>
      </div>
      <div className={FORM_WIZARD_PARTS.body}>
        {active && <h3 className={FORM_WIZARD_PARTS.heading}>{active.title}</h3>}
        {active?.description && (
          <p className={FORM_WIZARD_PARTS.description}>{active.description}</p>
        )}
        {children && <div className={FORM_WIZARD_PARTS.content}>{children}</div>}
        {summary && <p className={FORM_WIZARD_PARTS.summary}>{summary}</p>}
      </div>
      <div className={FORM_WIZARD_PARTS.footer}>
        <Button
          variant="secondary"
          size="sm"
          className={FORM_WIZARD_PARTS.previous}
          disabled={current === 0}
          onPress={() => {
            keepWizardFocus(root.current, current - 1);
            onStepChange?.(current - 1);
          }}
        >
          {previousLabel ?? labels.back}
        </Button>
        {/* One button through every step, so that it keeps the focus as the last one renames it. A
          step that cannot be left yet only says so: the native attribute, which is all a Button
          has, would drop the focus of the person who came to it with this button. */}
        <button
          type="button"
          className={classes(
            buttonClass({ variant: "primary", size: "sm" }),
            last ? FORM_WIZARD_PARTS.complete : FORM_WIZARD_PARTS.next,
          )}
          aria-disabled={!canAdvance || undefined}
          onClick={() => {
            if (!canAdvance) return;
            if (last) onComplete?.();
            else onStepChange?.(current + 1);
          }}
        >
          {last ? (completeLabel ?? labels.complete) : (nextLabel ?? labels.next)}
        </button>
      </div>
    </div>
  );
}
