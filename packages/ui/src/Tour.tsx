import {
  captureFocusOrigin,
  clampTourStep,
  classes,
  countLabel,
  dialogMachine,
  followTourTarget,
  overlayDismissable,
  rootAttributes,
  rootPart,
  TOUR_PARTS,
  type TourBaseProps,
  trackPointerFocus,
} from "@acme/ui-core";
import * as dialog from "@zag-js/dialog";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Button } from "./Button.tsx";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import { usePresence } from "./presence.ts";
import type { RootProps } from "./root.ts";
import { TriggerContext } from "./trigger.ts";

export type { TourStep } from "@acme/ui-core";

/** `className` and `style` are for the card, not for the scrim around it. */
export type TourProps = TourBaseProps &
  RootProps & {
    onStepChange?: (step: number) => void;
    /** Called with false as the tour is skipped, with Escape too, or finished. */
    onOpenChange?: (open: boolean) => void;
    onComplete?: () => void;
  };

/**
 * A walk through a screen, a step at a time: the page is dimmed but for the element a step is
 * about, and a card beside it says what it is. The card is a modal dialog named by the step's
 * title. A press on the page changes nothing, so that a tour is not lost to one.
 */
export function Tour(props: TourProps) {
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
  const labels = useLabels();
  const id = useId();
  const counterId = `${id}-counter`;
  const descriptionId = `${id}-description`;
  const backdrop = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  const [place, setPlace] = useState<HTMLDivElement | null>(null);
  const [light, setLight] = useState<HTMLDivElement | null>(null);

  const index = clampTourStep(currentStep, steps.length);
  const step = steps[index];
  const shown = open && step !== undefined;
  const last = index >= steps.length - 1;

  useEffect(() => {
    trackPointerFocus();
  }, []);
  useLayoutEffect(() => {
    if (shown && !wasOpen.current) opener.current = captureFocusOrigin(card.current);
    wasOpen.current = shown;
  }, [shown]);
  const service = useMachine(dialogMachine, {
    id,
    // The card's id is the app's when it gives one, and what points at the card follows it.
    ids: { content: props.id, description: descriptionId },
    open: shown,
    onOpenChange: (details) => {
      if (!details.open) onOpenChange?.(false);
    },
    dismissable: overlayDismissable({ dismissOnPressOutside: false }),
    // The card itself: a screen reader then reads the step's title and text first.
    initialFocusEl: () => card.current,
    // As Dialog's: WebKit leaves no focus on the control a pointer pressed.
    finalFocusEl: () => (opener.current?.isConnected ? opener.current : null),
  });
  const api = dialog.connect(service, normalizeProps);
  const present = usePresence(api.open, () => [backdrop.current, place]);

  // Before the step is painted, so that the card is not seen where the last step had it.
  const stepId = step?.id;
  const target = step?.target;
  useLayoutEffect(
    () => (shown && place && light ? followTourTarget(target, place, light) : undefined),
    [shown, place, light, stepId, target],
  );

  if (!present || !step) return null;
  return (
    <Portal>
      {/* Nothing inside opens an overlay from a control outside it. */}
      <TriggerContext value={null}>
        {/* The scrim, with the light as the hole in it. A press on it keeps the focus in the card:
          `data-inert-ignore` keeps it from turning inert with the page, which a press goes
          through. The scrim and the card stay shown through their exit animation; Zag would hide
          them as the tour closes. */}
        {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- not a control: the handler only keeps the focus where it is */}
        <div
          {...api.getBackdropProps()}
          data-inert-ignore=""
          ref={backdrop}
          hidden={false}
          onMouseDown={(event) => event.preventDefault()}
          className={TOUR_PARTS.backdrop}
        >
          <div ref={setLight} className={TOUR_PARTS.light} />
        </div>
        <div {...api.getPositionerProps()} className={TOUR_PARTS.positioner}>
          <div ref={setPlace} className={TOUR_PARTS.place}>
            <section
              {...mergeProps(api.getContentProps(), {
                ...rootAttributes(props),
                className: classes(rootPart("Tour"), className),
                style,
              })}
              ref={card}
              hidden={false}
              aria-describedby={`${counterId} ${descriptionId}`}
            >
              <div className={TOUR_PARTS.header}>
                <h2 {...api.getTitleProps()} className={TOUR_PARTS.title}>
                  {step.title}
                </h2>
                <span id={counterId} className={TOUR_PARTS.counter}>
                  <span aria-hidden="true">
                    {index + 1} / {steps.length}
                  </span>
                  <span className="sr-only">
                    {countLabel(labels.stepProgress, index, steps.length)}
                  </span>
                </span>
              </div>
              <p {...api.getDescriptionProps()} className={TOUR_PARTS.description}>
                {step.description}
              </p>
              <div className={TOUR_PARTS.footer}>
                <Button
                  variant="ghost"
                  size="sm"
                  className={TOUR_PARTS.skip}
                  onPress={() => onOpenChange?.(false)}
                >
                  {skipLabel ?? labels.skip}
                </Button>
                <div className={TOUR_PARTS.nav}>
                  <Button
                    variant="secondary"
                    size="sm"
                    className={TOUR_PARTS.previous}
                    disabled={index === 0}
                    onPress={() => onStepChange?.(index - 1)}
                  >
                    {previousLabel ?? labels.back}
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    className={last ? TOUR_PARTS.finish : TOUR_PARTS.next}
                    onPress={() => {
                      if (!last) {
                        onStepChange?.(index + 1);
                        return;
                      }
                      onComplete?.();
                      onOpenChange?.(false);
                    }}
                  >
                    {last ? (finishLabel ?? labels.finish) : (nextLabel ?? labels.next)}
                  </Button>
                </div>
              </div>
            </section>
          </div>
        </div>
      </TriggerContext>
    </Portal>
  );
}
