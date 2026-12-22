import { clampTourStep, classes, rootPart, TOUR_PARTS, type TourBaseProps } from "@acme/ui-core";
import { Show } from "solid-js";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { TourStep } from "@acme/ui-core";

export type TourProps = TourBaseProps &
  RootProps & {
    onStepChange?: (step: number) => void;
    onOpenChange?: (open: boolean) => void;
    onComplete?: () => void;
  };

const ROOT = rootPart("Tour");

export function Tour(props: TourProps) {
  const labels = useLabels();
  const safeStep = () => clampTourStep(props.currentStep, props.steps.length);
  const currentStep = () => props.steps[safeStep()];
  const isFirst = () => safeStep() <= 0;
  const isLast = () => safeStep() >= props.steps.length - 1;

  return (
    <Show when={props.open && currentStep()}>
      {(step) => (
        <div
          {...rootAttributes(props)}
          role="dialog"
          aria-label={step().title}
          class={classes(ROOT, props.class)}
          style={props.style}
        >
          <div class={TOUR_PARTS.header}>
            <h3 class={TOUR_PARTS.title}>{step().title}</h3>
            <span class={TOUR_PARTS.counter}>
              {safeStep() + 1} / {props.steps.length}
            </span>
          </div>
          <p class={TOUR_PARTS.description}>{step().description}</p>
          <div class={TOUR_PARTS.footer}>
            <button
              type="button"
              class={TOUR_PARTS.skip}
              onClick={() => props.onOpenChange?.(false)}
            >
              {props.skipLabel ?? labels().skip}
            </button>
            <div class={TOUR_PARTS.nav}>
              <button
                type="button"
                class={TOUR_PARTS.previous}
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
                    class={TOUR_PARTS.next}
                    onClick={() => props.onStepChange?.(safeStep() + 1)}
                  >
                    {props.nextLabel ?? "Next"}
                  </button>
                }
              >
                <button
                  type="button"
                  class={TOUR_PARTS.finish}
                  onClick={() => {
                    props.onComplete?.();
                    props.onOpenChange?.(false);
                  }}
                >
                  {props.finishLabel ?? labels().finish}
                </button>
              </Show>
            </div>
          </div>
        </div>
      )}
    </Show>
  );
}
