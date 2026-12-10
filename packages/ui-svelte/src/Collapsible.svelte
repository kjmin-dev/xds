<script module lang="ts">
  import type { CollapsibleBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  export type CollapsibleProps = CollapsibleBaseProps &
    RootProps & {
      children?: Snippet;
      onOpenChange?: (open: boolean) => void;
    };
</script>

<script lang="ts">
  import { chevronDown } from "@acme/tokens/icons";
  import { COLLAPSIBLE_PARTS, classes, rootAttributes, rootPart } from "@acme/ui-core";
  import { untrack } from "svelte";
  import Icon from "./Icon.svelte";

  let {
    title,
    open,
    defaultOpen = false,
    disabled = false,
    children,
    onOpenChange,
    class: className,
    style,
    ...rest
  }: CollapsibleProps = $props();

  let uncontrolledOpen = $state(untrack(() => defaultOpen));
  const isOpen = $derived(open !== undefined ? open : uncontrolledOpen);
  const baseId = $props.id();
  const triggerId = `${baseId}-trigger`;
  const panelId = `${baseId}-panel`;

  function toggle() {
    if (disabled) return;
    const next = !isOpen;
    if (open === undefined) uncontrolledOpen = next;
    onOpenChange?.(next);
  }
</script>

<div
  {...rootAttributes(rest)}
  class={classes(rootPart("Collapsible"), className)}
  {style}
  data-open={isOpen ? "true" : "false"}
>
  <button
    id={triggerId}
    type="button"
    class={COLLAPSIBLE_PARTS.trigger}
    aria-expanded={isOpen}
    aria-controls={panelId}
    {disabled}
    onclick={toggle}
  >
    <span class={COLLAPSIBLE_PARTS.title}>{title}</span>
    <span class={COLLAPSIBLE_PARTS.chevron} aria-hidden="true">
      <Icon icon={chevronDown} size="sm" />
    </span>
  </button>
  {#if isOpen}
    <div id={panelId} role="region" aria-labelledby={triggerId} class={COLLAPSIBLE_PARTS.panel}>
      <div class={COLLAPSIBLE_PARTS.content}>
        {@render children?.()}
      </div>
    </div>
  {/if}
</div>
