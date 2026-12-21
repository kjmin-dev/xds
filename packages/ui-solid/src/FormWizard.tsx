import {
  clampWizardStep,
  classes,
  FORM_WIZARD_PARTS,
  type FormWizardBaseProps,
  rootPart,
} from "@acme/ui-core";
import { type Element, For, Show } from "solid-js";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { FormWizardStep } from "@acme/ui-core";

export type FormWizardProps = FormWizardBaseProps &
  RootProps & {
    children?: Element;
    onStepChange?: (step: number) => void;
    onComplete?: () => void;
  };

const ROOT = rootPart("FormWizard");

export function FormWizard(props: FormWizardProps) {
  const labels = useLabels();
  const safeStep = () => clampWizardStep(props.currentStep, props.steps.length);
  const activeStep = () => props.steps[safeStep()];
  const isFirst = () => safeStep() <= 0;
  const isLast = () => props.steps.length === 0 || safeStep() >= props.steps.length - 1;
  const canAdvance = () => props.canAdvance ?? true;

  return (
    <div
      {...rootAttributes(props)}
      role="region"
      aria-label={props.label}
      class={classes(ROOT, props.class)}
      style={props.style}
    >
      <div class={FORM_WIZARD_PARTS.header}>
        <Show when={props.steps.length > 0}>
          <p class={FORM_WIZARD_PARTS.progress} role="status">
            Step {safeStep() + 1} of {props.steps.length}
          </p>
        </Show>
        <ol class={FORM_WIZARD_PARTS.steps}>
          <For each={props.steps}>
            {(step, index) => (
              <li
                class={FORM_WIZARD_PARTS.step}
                aria-current={index() === safeStep() ? "step" : undefined}
                data-status={
                  index() < safeStep()
                    ? "complete"
                    : index() === safeStep()
                      ? "current"
                      : "upcoming"
                }
              >
                <span class={FORM_WIZARD_PARTS.stepIndex}>{index() + 1}</span>
                <span class={FORM_WIZARD_PARTS.stepTitle}>{step.title}</span>
              </li>
            )}
          </For>
        </ol>
      </div>
      <div class={FORM_WIZARD_PARTS.body}>
        <Show when={activeStep()}>
          {(step) => (
            <>
              <h3 class={FORM_WIZARD_PARTS.heading}>{step().title}</h3>
              <Show when={step().description}>
                {(desc) => <p class={FORM_WIZARD_PARTS.description}>{desc()}</p>}
              </Show>
            </>
          )}
        </Show>
        <Show when={props.children}>
          <div class={FORM_WIZARD_PARTS.content}>{props.children}</div>
        </Show>
        <Show when={props.summary}>
          {(summary) => <p class={FORM_WIZARD_PARTS.summary}>{summary()}</p>}
        </Show>
      </div>
      <div class={FORM_WIZARD_PARTS.footer}>
        <button
          type="button"
          class={FORM_WIZARD_PARTS.previous}
          disabled={isFirst()}
          onClick={() => props.onStepChange?.(safeStep() - 1)}
        >
          {props.previousLabel ?? labels().back}
        </button>
        <Show
          when={isLast()}
          fallback={
            <button
              type="button"
              class={FORM_WIZARD_PARTS.next}
              disabled={!canAdvance()}
              onClick={() => props.onStepChange?.(safeStep() + 1)}
            >
              {props.nextLabel ?? "Next"}
            </button>
          }
        >
          <button
            type="button"
            class={FORM_WIZARD_PARTS.complete}
            disabled={!canAdvance()}
            onClick={() => props.onComplete?.()}
          >
            {props.completeLabel ?? labels().complete}
          </button>
        </Show>
      </div>
    </div>
  );
}
