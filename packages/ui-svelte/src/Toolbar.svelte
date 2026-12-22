<!--
  @component
  A row of controls that is one stop of the Tab key, the control focused last. The arrow keys,
  Home and End move between the controls, whichever they are.
-->
<script module lang="ts">
  import type { ToolbarBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  export type { ToolbarOrientation } from "@acme/ui-core";

  export type ToolbarProps = ToolbarBaseProps &
    RootProps & {
      children: Snippet;
    };
</script>

<script lang="ts">
  import { classes, manageToolbar, rootAttributes, rootPart } from "@acme/ui-core";

  let {
    label,
    orientation = "horizontal",
    children,
    class: className,
    style,
    ...rest
  }: ToolbarProps = $props();

  let root = $state<HTMLDivElement>();
  $effect(() => (root ? manageToolbar(root, orientation) : undefined));
</script>

<div
  {...rootAttributes(rest)}
  bind:this={root}
  role="toolbar"
  aria-label={label}
  aria-orientation={orientation}
  data-orientation={orientation}
  class={classes(rootPart("Toolbar"), className)}
  {style}
>
  {@render children()}
</div>
