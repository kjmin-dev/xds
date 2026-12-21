import {
  clampTourStep,
  classes,
  rootAttributes,
  rootPart,
  TOUR_PARTS,
  type TourBaseProps,
} from "@acme/ui-core";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";

export type { TourStep } from "@acme/ui-core";

export type TourProps = TourBaseProps &
  RootProps & {
    onStepChange?: (step: number) => void;
    onOpenChange?: (open: boolean) => void;
    onComplete?: () => void;
  };

/** Step-by-step coachmark walkthrough card guiding users through features. */
export function Tour(props: TourProps) {
  const labels = useLabels();
  const {
    open,
    steps,
    currentStep,
    skipLabel,
    previousLabel,
    nextLabel,
    finishLabel,
    onStepChange,
    onOpenChange,
    onComplete,
    className,
    style,
  } = props;

  if (!open || steps.length === 0) return null;

  const safeStep = clampTourStep(currentStep, steps.length);
  const step = steps[safeStep];
  if (!step) return null;

  const isFirst = safeStep <= 0;
  const isLast = safeStep >= steps.length - 1;
  const resolvedSkip = skipLabel ?? labels.skip;
  const resolvedPrevious = previousLabel ?? labels.back;
  const resolvedNext = nextLabel ?? "Next";
  const resolvedFinish = finishLabel ?? labels.finish;

  return (
    <div
      {...rootAttributes(props)}
      role="dialog"
      aria-label={step.title}
      className={classes(rootPart("Tour"), className)}
      style={style}
    >
      <div className={TOUR_PARTS.header}>
        <h3 className={TOUR_PARTS.title}>{step.title}</h3>
        <span className={TOUR_PARTS.counter}>
          {safeStep + 1} / {steps.length}
        </span>
      </div>
      <p className={TOUR_PARTS.description}>{step.description}</p>
      <div className={TOUR_PARTS.footer}>
        <button type="button" className={TOUR_PARTS.skip} onClick={() => onOpenChange?.(false)}>
          {resolvedSkip}
        </button>
        <div className={TOUR_PARTS.nav}>
          <button
            type="button"
            className={TOUR_PARTS.previous}
            disabled={isFirst}
            onClick={() => onStepChange?.(safeStep - 1)}
          >
            {resolvedPrevious}
          </button>
          {isLast ? (
            <button
              type="button"
              className={TOUR_PARTS.finish}
              onClick={() => {
                onComplete?.();
                onOpenChange?.(false);
              }}
            >
              {resolvedFinish}
            </button>
          ) : (
            <button
              type="button"
              className={TOUR_PARTS.next}
              onClick={() => onStepChange?.(safeStep + 1)}
            >
              {resolvedNext}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
