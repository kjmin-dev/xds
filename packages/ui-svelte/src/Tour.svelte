<script module lang="ts">
  import type { TourBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { TourStep } from "@acme/ui-core";

  export type TourProps = TourBaseProps &
    RootProps & {
      onStepChange?: (step: number) => void;
      onOpenChange?: (open: boolean) => void;
      onComplete?: () => void;
    };
</script>

<script lang="ts">
  import { clampTourStep, classes, rootAttributes, rootPart, TOUR_PARTS } from "@acme/ui-core";
  import { useLabels } from "./labels.svelte.ts";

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

  const labels = useLabels();
  const safeStep = $derived(clampTourStep(currentStep, steps.length));
  const step = $derived(steps[safeStep]);
  const isFirst = $derived(safeStep <= 0);
  const isLast = $derived(safeStep >= steps.length - 1);
</script>

{#if open && step}
  <div
    {...rootAttributes(rest)}
    role="dialog"
    aria-label={step.title}
    class={classes(rootPart("Tour"), className)}
    {style}
  >
    <div class={TOUR_PARTS.header}>
      <h3 class={TOUR_PARTS.title}>{step.title}</h3>
      <span class={TOUR_PARTS.counter}>{safeStep + 1} / {steps.length}</span>
    </div>
    <p class={TOUR_PARTS.description}>{step.description}</p>
    <div class={TOUR_PARTS.footer}>
      <button type="button" class={TOUR_PARTS.skip} onclick={() => onOpenChange?.(false)}>
        {skipLabel ?? labels().skip}
      </button>
      <div class={TOUR_PARTS.nav}>
        <button
          type="button"
          class={TOUR_PARTS.previous}
          disabled={isFirst}
          onclick={() => onStepChange?.(safeStep - 1)}
        >
          {previousLabel ?? labels().back}
        </button>
        {#if isLast}
          <button
            type="button"
            class={TOUR_PARTS.finish}
            onclick={() => {
              onComplete?.();
              onOpenChange?.(false);
            }}
          >
            {finishLabel ?? labels().finish}
          </button>
        {:else}
          <button
            type="button"
            class={TOUR_PARTS.next}
            onclick={() => onStepChange?.(safeStep + 1)}
          >
            {nextLabel ?? "Next"}
          </button>
        {/if}
      </div>
    </div>
  </div>
{/if}
