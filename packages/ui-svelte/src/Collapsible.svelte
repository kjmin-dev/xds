<!--
  @component
  Single-region disclosure toggled by a header button. A closed body is hidden, but the browser's
  find in page still opens it unless it is `disabled`.
-->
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
  import { createPanel } from "./panel.svelte.ts";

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

  const panel = createPanel(
    () => isOpen,
    () => {
      if (!isOpen) toggle();
    },
    () => !disabled,
  );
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
  <!-- A group and not a region, as an Accordion's body is: a page of these would fill the list of
       landmarks. -->
  <div
    id={panelId}
    {@attach panel.toggle}
    {@attach panel.find}
    hidden={panel.hidden}
    role="group"
    aria-labelledby={triggerId}
    aria-hidden={isOpen ? undefined : "true"}
    class={COLLAPSIBLE_PARTS.panel}
  >
    <div class={COLLAPSIBLE_PARTS.content}>
      {@render children?.()}
    </div>
  </div>
</div>
