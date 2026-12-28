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
    countSeconds,
    reasoningDuration,
    reasoningStatusLabel,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";
  import { controllable } from "./controllable.svelte.ts";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";
  import { createPanel } from "./panel.svelte.ts";

  // `open` stays in the rest, where whether it is given at all can be asked.
  let {
    steps,
    title,
    summary,
    streaming = false,
    durationMs,
    defaultOpen = false,
    onOpenChange,
    class: className,
    style,
    ...rest
  }: ReasoningProps = $props();

  const labels = useLabels();
  const control = controllable<boolean | undefined, boolean>(
    () => rest,
    "open",
    () => rest.open,
    () => defaultOpen,
    () => onOpenChange,
  );
  const isOpen = $derived(control.current ?? false);
  const baseId = $props.id();
  const triggerId = `${baseId}-trigger`;
  const panelId = `${baseId}-panel`;
  const panel = createPanel(
    () => isOpen,
    () => {
      if (!isOpen) control.set(true);
    },
  );

  const counts = $derived(streaming && durationMs === undefined);
  let seconds = $state<number>();
  $effect(() => (counts ? countSeconds((next) => (seconds = next)) : undefined));
  const duration = $derived(reasoningDuration(durationMs, seconds));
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
    onclick={() => control.set(!isOpen)}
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
    {#if duration !== undefined}
      <!-- While it counts it is no news: the button's name would change every second. -->
      <span class={REASONING_PARTS.duration} aria-hidden={counts || undefined}>{duration}</span>
    {/if}
    <span class={REASONING_PARTS.chevron} aria-hidden="true">
      <Icon icon={chevronDown} size="sm" />
    </span>
  </button>
  <div
    id={panelId}
    {@attach panel.toggle}
    {@attach panel.find}
    hidden={panel.hidden}
    role="group"
    aria-labelledby={triggerId}
    aria-hidden={isOpen ? undefined : "true"}
    class={REASONING_PARTS.panel}
  >
    <ol class={REASONING_PARTS.list}>
      {#each steps as step (step.id)}
        <li class={REASONING_PARTS.step} data-status={step.status ?? "done"}>
          <span class={REASONING_PARTS.stepDot} aria-hidden="true"></span>
          <span class={REASONING_PARTS.stepText}>
            <span class="sr-only">{reasoningStatusLabel(step.status ?? "done", labels())}</span>
            {step.label}
            {#if step.detail}
              <span class={REASONING_PARTS.stepDetail}>{step.detail}</span>
            {/if}
          </span>
        </li>
      {/each}
    </ol>
  </div>
</div>
