import {
  buttonClass,
  clampWizardStep,
  classes,
  countLabel,
  FORM_WIZARD_PARTS,
  type FormWizardBaseProps,
  keepWizardFocus,
  rootPart,
  wizardStepStatus,
} from "@acme/ui-core";
import { type Element, For, Show } from "solid-js";
import { Button } from "./Button.tsx";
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

/** Multi-step form container pairing step indicators with validation-gated navigation. */
export function FormWizard(props: FormWizardProps) {
  const labels = useLabels();
  let root: HTMLDivElement | undefined;
  const current = () => clampWizardStep(props.currentStep, props.steps.length);
  const active = () => props.steps[current()];
  const last = () => current() >= props.steps.length - 1;
  const canAdvance = () => props.canAdvance ?? true;

  return (
    <div
      {...rootAttributes(props)}
      ref={(element) => (root = element)}
      role="region"
      aria-label={props.label}
      class={classes(ROOT, props.class)}
      style={props.style}
    >
      <div class={FORM_WIZARD_PARTS.header}>
        <Show when={props.steps.length > 0}>
          <p class={FORM_WIZARD_PARTS.progress} role="status">
            {countLabel(labels().stepProgress, current(), props.steps.length)}
          </p>
        </Show>
        <ol class={FORM_WIZARD_PARTS.steps}>
          <For each={props.steps}>
            {(step, index) => (
              <li
                class={FORM_WIZARD_PARTS.step}
                aria-current={index() === current() ? "step" : undefined}
                data-status={wizardStepStatus(index(), current())}
              >
                <span class={FORM_WIZARD_PARTS.stepIndex}>{index() + 1}</span>
                <span class={FORM_WIZARD_PARTS.stepTitle}>{step.title}</span>
                <Show when={step.optional}>
                  <span class={FORM_WIZARD_PARTS.optional}>{labels().optional}</span>
                </Show>
              </li>
            )}
          </For>
        </ol>
      </div>
      <div class={FORM_WIZARD_PARTS.body}>
        <Show when={active()}>
          {(step) => (
            <>
              <h3 class={FORM_WIZARD_PARTS.heading}>{step().title}</h3>
              <Show when={step().description}>
                {(description) => <p class={FORM_WIZARD_PARTS.description}>{description()}</p>}
              </Show>
            </>
          )}
        </Show>
        {/* `when` reads the slot once, and the accessor hands back those same nodes. */}
        <Show when={props.children}>
          {(content) => <div class={FORM_WIZARD_PARTS.content}>{content()}</div>}
        </Show>
        <Show when={props.summary}>
          {(summary) => <p class={FORM_WIZARD_PARTS.summary}>{summary()}</p>}
        </Show>
      </div>
      <div class={FORM_WIZARD_PARTS.footer}>
        <Button
          variant="secondary"
          size="sm"
          class={FORM_WIZARD_PARTS.previous}
          disabled={current() === 0}
          onPress={() => {
            keepWizardFocus(root, current() - 1);
            props.onStepChange?.(current() - 1);
          }}
        >
          {props.previousLabel ?? labels().back}
        </Button>
        {/* One button through every step, so that it keeps the focus as the last one renames it. A
          step that cannot be left yet only says so: the native attribute, which is all a Button
          has, would drop the focus of the person who came to it with this button. */}
        <button
          type="button"
          class={classes(
            buttonClass({ variant: "primary", size: "sm" }),
            last() ? FORM_WIZARD_PARTS.complete : FORM_WIZARD_PARTS.next,
          )}
          aria-disabled={canAdvance() ? undefined : "true"}
          onClick={() => {
            if (!canAdvance()) return;
            if (last()) props.onComplete?.();
            else props.onStepChange?.(current() + 1);
          }}
        >
          {last() ? (props.completeLabel ?? labels().complete) : (props.nextLabel ?? labels().next)}
        </button>
      </div>
    </div>
  );
}
