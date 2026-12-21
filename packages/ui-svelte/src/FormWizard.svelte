<script module lang="ts">
  import type { FormWizardBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  export type { FormWizardStep } from "@acme/ui-core";

  export type FormWizardProps = FormWizardBaseProps &
    RootProps & {
      children?: Snippet;
      onStepChange?: (step: number) => void;
      onComplete?: () => void;
    };
</script>

<script lang="ts">
  import {
    clampWizardStep,
    classes,
    FORM_WIZARD_PARTS,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";
  import { useLabels } from "./labels.svelte.ts";

  let {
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
    class: className,
    style,
    ...rest
  }: FormWizardProps = $props();

  const labels = useLabels();
  const safeStep = $derived(clampWizardStep(currentStep, steps.length));
  const activeStep = $derived(steps[safeStep]);
  const isFirst = $derived(safeStep <= 0);
  const isLast = $derived(steps.length === 0 || safeStep >= steps.length - 1);
</script>

<div
  {...rootAttributes(rest)}
  role="region"
  aria-label={label}
  class={classes(rootPart("FormWizard"), className)}
  {style}
>
  <div class={FORM_WIZARD_PARTS.header}>
    {#if steps.length > 0}
      <p class={FORM_WIZARD_PARTS.progress} role="status">
        Step {safeStep + 1} of {steps.length}
      </p>
    {/if}
    <ol class={FORM_WIZARD_PARTS.steps}>
      {#each steps as step, index (step.id)}
        <li
          class={FORM_WIZARD_PARTS.step}
          aria-current={index === safeStep ? "step" : undefined}
          data-status={index < safeStep ? "complete" : index === safeStep ? "current" : "upcoming"}
        >
          <span class={FORM_WIZARD_PARTS.stepIndex}>{index + 1}</span>
          <span class={FORM_WIZARD_PARTS.stepTitle}>{step.title}</span>
        </li>
      {/each}
    </ol>
  </div>
  <div class={FORM_WIZARD_PARTS.body}>
    {#if activeStep}
      <h3 class={FORM_WIZARD_PARTS.heading}>{activeStep.title}</h3>
      {#if activeStep.description}
        <p class={FORM_WIZARD_PARTS.description}>{activeStep.description}</p>
      {/if}
    {/if}
    {#if children}
      <div class={FORM_WIZARD_PARTS.content}>
        {@render children()}
      </div>
    {/if}
    {#if summary}
      <p class={FORM_WIZARD_PARTS.summary}>{summary}</p>
    {/if}
  </div>
  <div class={FORM_WIZARD_PARTS.footer}>
    <button
      type="button"
      class={FORM_WIZARD_PARTS.previous}
      disabled={isFirst}
      onclick={() => onStepChange?.(safeStep - 1)}
    >
      {previousLabel ?? labels().back}
    </button>
    {#if isLast}
      <button
        type="button"
        class={FORM_WIZARD_PARTS.complete}
        disabled={!canAdvance}
        onclick={() => onComplete?.()}
      >
        {completeLabel ?? labels().complete}
      </button>
    {:else}
      <button
        type="button"
        class={FORM_WIZARD_PARTS.next}
        disabled={!canAdvance}
        onclick={() => onStepChange?.(safeStep + 1)}
      >
        {nextLabel ?? "Next"}
      </button>
    {/if}
  </div>
</div>
