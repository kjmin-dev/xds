<script module lang="ts">
  import type { ReasoningBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { ReasoningStep, ReasoningStepStatus } from "@acme/ui-core";

  export type ReasoningProps = ReasoningBaseProps &
    RootProps & {
      onOpenChange?: (open: boolean) => void;
    };
</script>

<script lang="ts">
  import { chevronDown, sparkles } from "@acme/tokens/icons";
  import {
    REASONING_PARTS,
    classes,
    formatDurationMs,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";
  import { untrack } from "svelte";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";

  let {
    steps,
    title,
    summary,
    streaming = false,
    durationMs,
    open,
    defaultOpen = false,
    onOpenChange,
    class: className,
    style,
    ...rest
  }: ReasoningProps = $props();

  const labels = useLabels();
  let uncontrolledOpen = $state(untrack(() => defaultOpen));
  const isOpen = $derived(open !== undefined ? open : uncontrolledOpen);
  const baseId = $props.id();
  const triggerId = `${baseId}-trigger`;
  const panelId = `${baseId}-panel`;

  function toggle() {
    const next = !isOpen;
    if (open === undefined) uncontrolledOpen = next;
    onOpenChange?.(next);
  }
</script>

<div
  {...rootAttributes(rest)}
  class={classes(rootPart("Reasoning"), className)}
  {style}
  data-open={isOpen ? "true" : "false"}
  data-streaming={streaming ? "true" : "false"}
>
  <button
    id={triggerId}
    type="button"
    class={REASONING_PARTS.trigger}
    aria-expanded={isOpen}
    aria-controls={panelId}
    onclick={toggle}
  >
    <span class={REASONING_PARTS.header}>
      <span class={REASONING_PARTS.icon} aria-hidden="true">
        <Icon icon={sparkles} size="sm" />
      </span>
      <span class={REASONING_PARTS.title}>{title ?? labels().reasoning}</span>
      {#if summary}
        <span class={REASONING_PARTS.summary}>{summary}</span>
      {/if}
    </span>
    {#if durationMs !== undefined}
      <span class={REASONING_PARTS.duration}>{formatDurationMs(durationMs)}</span>
    {/if}
    <span class={REASONING_PARTS.chevron} aria-hidden="true">
      <Icon icon={chevronDown} size="sm" />
    </span>
  </button>
  {#if isOpen}
    <div id={panelId} role="region" aria-labelledby={triggerId} class={REASONING_PARTS.panel}>
      <ol class={REASONING_PARTS.list}>
        {#each steps as step (step.id)}
          <li class={REASONING_PARTS.step} data-status={step.status ?? "done"}>
            <span class={REASONING_PARTS.stepDot} aria-hidden="true"></span>
            <span class={REASONING_PARTS.stepText}>{step.text}</span>
          </li>
        {/each}
      </ol>
    </div>
  {/if}
</div>
