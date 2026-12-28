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
  import { controllable } from "./controllable.svelte.ts";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";
  import { createPanel } from "./panel.svelte.ts";

  // `open` stays in the rest, where whether it is given at all can be asked.
  let {
    name,
    status,
    input,
    output,
    durationMs,
    defaultOpen = false,
    onOpenChange,
    class: className,
    style,
    ...rest
  }: ToolCallProps = $props();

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
    onclick={() => control.set(!isOpen)}
  >
    <span class={TOOL_CALL_PARTS.header}>
      <span class={TOOL_CALL_PARTS.status}>{toolCallStatusLabel(status, labels())}</span>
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
  <div
    id={panelId}
    {@attach panel.toggle}
    {@attach panel.find}
    hidden={panel.hidden}
    role="group"
    aria-labelledby={triggerId}
    aria-hidden={isOpen ? undefined : "true"}
    class={TOOL_CALL_PARTS.panel}
  >
    {#if input}
      <div class={TOOL_CALL_PARTS.section}>
        <span class={TOOL_CALL_PARTS.sectionLabel}>{labels().toolInput}</span>
        <pre class={TOOL_CALL_PARTS.code}>{input}</pre>
      </div>
    {/if}
    {#if output}
      <div class={TOOL_CALL_PARTS.section}>
        <span class={TOOL_CALL_PARTS.sectionLabel}>{labels().toolOutput}</span>
        <pre class={TOOL_CALL_PARTS.code}>{output}</pre>
      </div>
    {/if}
  </div>
</div>
