import {
  captureFocusOrigin,
  clampTourStep,
  classes,
  countLabel,
  dialogMachine,
  followTourTarget,
  overlayDismissable,
  rootPart,
  TOUR_PARTS,
  type TourBaseProps,
  trackPointerFocus,
} from "@acme/ui-core";
import * as dialog from "@zag-js/dialog";
import { normalizeProps, useMachine } from "@zag-js/solid";
import { createEffect, createMemo, createSignal, createUniqueId, onSettled, Show } from "solid-js";
import { Button } from "./Button.tsx";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import { createPresence } from "./presence.ts";
import { type RootProps, rootAttributes } from "./root.ts";
import { TriggerContext } from "./trigger.ts";
import { withStyle } from "./zag-style.ts";

export type { TourStep } from "@acme/ui-core";

export type TourProps = TourBaseProps &
  RootProps & {
    onStepChange?: (step: number) => void;
    /** Called with false as the tour is skipped, with Escape too, or finished. */
    onOpenChange?: (open: boolean) => void;
    onComplete?: () => void;
  };

const ROOT = rootPart("Tour");

/**
 * A walk through a screen, a step at a time: the page is dimmed but for the element a step is
 * about, and a card beside it says what it is. The card is a modal dialog named by the step's
 * title. A press on the page changes nothing, so that a tour is not lost to one.
 *
 * Its `class` and `style` are the card's, not the scrim's.
 */
export function Tour(props: TourProps) {
  const labels = useLabels();
  const id = createUniqueId();
  const counterId = `${id}-counter`;
  const descriptionId = `${id}-description`;
  let backdrop: HTMLDivElement | undefined;
  let card: HTMLElement | undefined;
  let opener: HTMLElement | null = null;
  let wasOpen = false;
  const [place, setPlace] = createSignal<HTMLDivElement>();
  const [light, setLight] = createSignal<HTMLDivElement>();

  const index = createMemo(() => clampTourStep(props.currentStep, props.steps.length));
  const step = () => props.steps[index()];
  const shown = createMemo(() => props.open && step() !== undefined);
  const last = () => index() >= props.steps.length - 1;

  onSettled(() => {
    trackPointerFocus();
  });
  createEffect(shown, (isOpen) => {
    if (isOpen && !wasOpen) opener = captureFocusOrigin(card);
    wasOpen = isOpen;
  });
  const service = useMachine(dialogMachine, () => ({
    id,
    // The app's id goes on the card, where Zag looks for it by this one.
    ids: { content: props.id, description: descriptionId },
    open: shown(),
    onOpenChange: (details: dialog.OpenChangeDetails) => {
      if (!details.open) props.onOpenChange?.(false);
    },
    dismissable: overlayDismissable({ dismissOnPressOutside: false }),
    // The card itself: a screen reader then reads the step's title and text first.
    initialFocusEl: () => card ?? null,
    // As Dialog's: WebKit leaves no focus on the control a pointer pressed.
    finalFocusEl: () => (opener?.isConnected ? opener : null),
  }));
  const api = createMemo(() => dialog.connect(service, normalizeProps));
  const contentProps = withStyle(
    () => api().getContentProps(),
    () => props.style,
    rootAttributes(props),
  );
  const present = createPresence(
    () => api().open,
    () => [backdrop, place()],
  );
  // Memos, so that the card is not sent back to its target by a draw that leaves the step as it is.
  const stepId = createMemo(() => step()?.id);
  const target = createMemo(() => step()?.target);
  createEffect(
    () => [shown(), place(), light(), target(), stepId()] as const,
    ([isOpen, at, lit, element]) =>
      isOpen && at && lit ? followTourTarget(element, at, lit) : undefined,
  );

  return (
    <Show when={present() && step() !== undefined}>
      <Portal>
        {/* Nothing inside opens an overlay from a control outside it. */}
        <TriggerContext value={null}>
          {/* The scrim, with the light as the hole in it. A press on it keeps the focus in the
              card: `data-inert-ignore` keeps it from turning inert with the page, which a press
              goes through. The scrim and the card stay shown through their exit animation; Zag
              would hide them as the tour closes. */}
          {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- not a control: the handler only keeps the focus where it is */}
          <div
            {...api().getBackdropProps()}
            data-inert-ignore=""
            ref={(element) => (backdrop = element)}
            hidden={false}
            onMouseDown={(event) => event.preventDefault()}
            class={TOUR_PARTS.backdrop}
          >
            <div ref={setLight} class={TOUR_PARTS.light} />
          </div>
          <div {...api().getPositionerProps()} class={TOUR_PARTS.positioner}>
            <div ref={setPlace} class={TOUR_PARTS.place}>
              <section
                {...contentProps}
                ref={(element) => (card = element)}
                hidden={false}
                aria-describedby={`${counterId} ${descriptionId}`}
                class={classes(ROOT, props.class)}
              >
                <div class={TOUR_PARTS.header}>
                  <h2 {...api().getTitleProps()} class={TOUR_PARTS.title}>
                    {step()?.title}
                  </h2>
                  <span id={counterId} class={TOUR_PARTS.counter}>
                    <span aria-hidden="true">
                      {index() + 1} / {props.steps.length}
                    </span>
                    <span class="sr-only">
                      {countLabel(labels().stepProgress, index(), props.steps.length)}
                    </span>
                  </span>
                </div>
                <p {...api().getDescriptionProps()} class={TOUR_PARTS.description}>
                  {step()?.description}
                </p>
                <div class={TOUR_PARTS.footer}>
                  <Button
                    variant="ghost"
                    size="sm"
                    class={TOUR_PARTS.skip}
                    onPress={() => props.onOpenChange?.(false)}
                  >
                    {props.skipLabel ?? labels().skip}
                  </Button>
                  <div class={TOUR_PARTS.nav}>
                    <Button
                      variant="secondary"
                      size="sm"
                      class={TOUR_PARTS.previous}
                      disabled={index() === 0}
                      onPress={() => props.onStepChange?.(index() - 1)}
                    >
                      {props.previousLabel ?? labels().back}
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      class={last() ? TOUR_PARTS.finish : TOUR_PARTS.next}
                      onPress={() => {
                        if (!last()) {
                          props.onStepChange?.(index() + 1);
                          return;
                        }
                        props.onComplete?.();
                        props.onOpenChange?.(false);
                      }}
                    >
                      {last()
                        ? (props.finishLabel ?? labels().finish)
                        : (props.nextLabel ?? labels().next)}
                    </Button>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </TriggerContext>
      </Portal>
    </Show>
  );
}
