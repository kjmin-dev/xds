<!--
  @component
  Multi-step form container pairing step indicators with validation-gated navigation.
-->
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
    buttonClass,
    clampWizardStep,
    classes,
    countLabel,
    FORM_WIZARD_PARTS,
    keepWizardFocus,
    rootAttributes,
    rootPart,
    wizardStepStatus,
  } from "@acme/ui-core";
  import Button from "./Button.svelte";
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
  const last = $derived(safeStep >= steps.length - 1);
  let root = $state<HTMLDivElement>();
</script>

<div
  {...rootAttributes(rest)}
  bind:this={root}
  role="region"
  aria-label={label}
  class={classes(rootPart("FormWizard"), className)}
  {style}
>
  <div class={FORM_WIZARD_PARTS.header}>
    {#if steps.length > 0}
      <p class={FORM_WIZARD_PARTS.progress} role="status">
        {countLabel(labels().stepProgress, safeStep, steps.length)}
      </p>
    {/if}
    <ol class={FORM_WIZARD_PARTS.steps}>
      {#each steps as step, index (step.id)}
        <li
          class={FORM_WIZARD_PARTS.step}
          aria-current={index === safeStep ? "step" : undefined}
          data-status={wizardStepStatus(index, safeStep)}
        >
          <span class={FORM_WIZARD_PARTS.stepIndex}>{index + 1}</span>
          <span class={FORM_WIZARD_PARTS.stepTitle}>{step.title}</span>
          {#if step.optional}
            <span class={FORM_WIZARD_PARTS.optional}>{labels().optional}</span>
          {/if}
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
    <Button
      variant="secondary"
      size="sm"
      class={FORM_WIZARD_PARTS.previous}
      disabled={safeStep === 0}
      onPress={() => {
        keepWizardFocus(root, safeStep - 1);
        onStepChange?.(safeStep - 1);
      }}
    >
      {previousLabel ?? labels().back}
    </Button>
    <!-- One button through every step, so that it keeps the focus as the last one renames it. A
      step that cannot be left yet only says so: the native attribute, which is all a Button has,
      would drop the focus of the person who came to it with this button. -->
    <button
      type="button"
      class={classes(
        buttonClass({ variant: "primary", size: "sm" }),
        last ? FORM_WIZARD_PARTS.complete : FORM_WIZARD_PARTS.next,
      )}
      aria-disabled={!canAdvance || undefined}
      onclick={() => {
        if (!canAdvance) return;
        if (last) onComplete?.();
        else onStepChange?.(safeStep + 1);
      }}
    >
      {last ? (completeLabel ?? labels().complete) : (nextLabel ?? labels().next)}
    </button>
  </div>
</div>
