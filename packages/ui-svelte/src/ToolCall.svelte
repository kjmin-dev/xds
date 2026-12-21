<script module lang="ts">
  import type { ToolCallBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { ToolCallStatus } from "@acme/ui-core";

  export type ToolCallProps = ToolCallBaseProps &
    RootProps & {
      onOpenChange?: (open: boolean) => void;
    };
</script>

<script lang="ts">
  import { chevronDown } from "@acme/tokens/icons";
  import {
    TOOL_CALL_PARTS,
    classes,
    formatToolDurationMs,
    rootAttributes,
    rootPart,
    toolCallStatusLabel,
  } from "@acme/ui-core";
  import { untrack } from "svelte";
  import Icon from "./Icon.svelte";

  let {
    name,
    status,
    input,
    output,
    durationMs,
    open,
    defaultOpen = false,
    onOpenChange,
    class: className,
    style,
    ...rest
  }: ToolCallProps = $props();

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
  class={classes(rootPart("ToolCall"), className)}
  {style}
  data-status={status}
  data-open={isOpen ? "true" : "false"}
>
  <button
    id={triggerId}
    type="button"
    class={TOOL_CALL_PARTS.trigger}
    aria-expanded={isOpen}
    aria-controls={panelId}
    onclick={toggle}
  >
    <span class={TOOL_CALL_PARTS.header}>
      <span class={TOOL_CALL_PARTS.status}>{toolCallStatusLabel(status)}</span>
      <span class={TOOL_CALL_PARTS.name}>{name}</span>
    </span>
    <span class={TOOL_CALL_PARTS.meta}>
      {#if durationMs !== undefined}
        <span class={TOOL_CALL_PARTS.duration}>{formatToolDurationMs(durationMs)}</span>
      {/if}
      <span class={TOOL_CALL_PARTS.chevron} aria-hidden="true">
        <Icon icon={chevronDown} size="sm" />
      </span>
    </span>
  </button>
  {#if isOpen}
    <div id={panelId} role="region" aria-labelledby={triggerId} class={TOOL_CALL_PARTS.panel}>
      {#if input}
        <div class={TOOL_CALL_PARTS.section}>
          <span class={TOOL_CALL_PARTS.sectionLabel}>Input</span>
          <pre class={TOOL_CALL_PARTS.code}>{input}</pre>
        </div>
      {/if}
      {#if output}
        <div class={TOOL_CALL_PARTS.section}>
          <span class={TOOL_CALL_PARTS.sectionLabel}>Output</span>
          <pre class={TOOL_CALL_PARTS.code}>{output}</pre>
        </div>
      {/if}
    </div>
  {/if}
</div>
