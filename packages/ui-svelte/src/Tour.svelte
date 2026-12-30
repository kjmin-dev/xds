<!--
  @component
  A walk through a screen, a step at a time: the page is dimmed but for the element a step is
  about, and a card beside it says what it is. The card is a modal dialog named by the step's
  title. A press on the page changes nothing, so that a tour is not lost to one.

  Its `class` and `style` are the card's, not the scrim's.
-->
<script module lang="ts">
  import type { TourBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { TourStep } from "@acme/ui-core";

  export type TourProps = TourBaseProps &
    RootProps & {
      onStepChange?: (step: number) => void;
      /** Called with false as the tour is skipped, with Escape too, or finished. */
      onOpenChange?: (open: boolean) => void;
      onComplete?: () => void;
    };
</script>

<script lang="ts">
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
    trackPointerFocus,
  } from "@acme/ui-core";
  import * as dialog from "@zag-js/dialog";
  import { mergeProps, normalizeProps, useMachine } from "@zag-js/svelte";
  import { untrack } from "svelte";
  import Button from "./Button.svelte";
  import { useLabels } from "./labels.svelte.ts";
  import Portal from "./Portal.svelte";
  import { createPresence } from "./presence.svelte.ts";
  import { resetTrigger } from "./trigger.svelte.ts";

  let {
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
    class: className,
    style,
    ...rest
  }: TourProps = $props();

  const id = $props.id();
  const counterId = `${id}-counter`;
  const descriptionId = `${id}-description`;
  const labels = useLabels();
  let backdrop = $state<HTMLDivElement>();
  let light = $state<HTMLDivElement>();
  let place = $state<HTMLDivElement>();
  let card = $state<HTMLElement>();
  let opener: HTMLElement | null = null;
  let wasOpen = false;

  const index = $derived(clampTourStep(currentStep, steps.length));
  const step = $derived(steps[index]);
  const shown = $derived(open && step !== undefined);
  const last = $derived(index >= steps.length - 1);

  $effect.pre(() => {
    trackPointerFocus();
    if (shown && !wasOpen) opener = untrack(() => captureFocusOrigin(card));
    wasOpen = shown;
  });
  const service = useMachine(dialogMachine, () => ({
    id,
    // The app's id goes on the card, where Zag looks for it by this one.
    ids: { content: rest.id, description: descriptionId },
    open: shown,
    onOpenChange: (details: dialog.OpenChangeDetails) => {
      if (!details.open) onOpenChange?.(false);
    },
    dismissable: overlayDismissable({ dismissOnPressOutside: false }),
    // The card itself: a screen reader then reads the step's title and text first.
    initialFocusEl: () => card ?? null,
    // As Dialog's: WebKit leaves no focus on the control a pointer pressed.
    finalFocusEl: () => (opener?.isConnected ? opener : null),
  }));
  const api = $derived(dialog.connect(service, normalizeProps));
  const present = createPresence(
    () => api.open,
    () => [backdrop, place],
  );
  // Derived, so that the card is not sent back to its target by a list of steps that is new and
  // leaves the step as it is.
  const target = $derived(step?.target);
  const stepId = $derived(step?.id);
  $effect(() => {
    void stepId;
    if (!shown || !place || !light) return;
    return followTourTarget(target, place, light);
  });
  // Nothing inside opens an overlay from a control outside it.
  resetTrigger();

  function forward() {
    if (!last) {
      onStepChange?.(index + 1);
      return;
    }
    onComplete?.();
    onOpenChange?.(false);
  }
</script>

{#if present() && step}
  <Portal>
    <!-- The scrim, with the light as the hole in it. A press on it keeps the focus in the card:
         `data-inert-ignore` keeps it from turning inert with the page, which a press goes
         through. The scrim and the card stay shown through their exit animation; Zag would hide
         them as the tour closes. -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      {...api.getBackdropProps()}
      data-inert-ignore=""
      bind:this={backdrop}
      hidden={false}
      onmousedown={(event) => event.preventDefault()}
      class={TOUR_PARTS.backdrop}
    >
      <div bind:this={light} class={TOUR_PARTS.light}></div>
    </div>
    <div {...api.getPositionerProps()} class={TOUR_PARTS.positioner}>
      <div bind:this={place} class={TOUR_PARTS.place}>
        <section
          {...mergeProps(api.getContentProps(), {
            ...rootAttributes(rest),
            class: classes(rootPart("Tour"), className),
            style,
          })}
          bind:this={card}
          hidden={false}
          aria-describedby={`${counterId} ${descriptionId}`}
        >
          <div class={TOUR_PARTS.header}>
            <h2 {...api.getTitleProps()} class={TOUR_PARTS.title}>{step.title}</h2>
            <span id={counterId} class={TOUR_PARTS.counter}>
              <span aria-hidden="true">{index + 1} / {steps.length}</span>
              <span class="sr-only">{countLabel(labels().stepProgress, index, steps.length)}</span>
            </span>
          </div>
          <p {...api.getDescriptionProps()} class={TOUR_PARTS.description}>{step.description}</p>
          <div class={TOUR_PARTS.footer}>
            <Button
              variant="ghost"
              size="sm"
              class={TOUR_PARTS.skip}
              onPress={() => onOpenChange?.(false)}
            >
              {skipLabel ?? labels().skip}
            </Button>
            <div class={TOUR_PARTS.nav}>
              <Button
                variant="secondary"
                size="sm"
                class={TOUR_PARTS.previous}
                disabled={index === 0}
                onPress={() => onStepChange?.(index - 1)}
              >
                {previousLabel ?? labels().back}
              </Button>
              <Button
                variant="primary"
                size="sm"
                class={last ? TOUR_PARTS.finish : TOUR_PARTS.next}
                onPress={forward}
              >
                {last ? (finishLabel ?? labels().finish) : (nextLabel ?? labels().next)}
              </Button>
            </div>
          </div>
        </section>
      </div>
    </div>
  </Portal>
{/if}
