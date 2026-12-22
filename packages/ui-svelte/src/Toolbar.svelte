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
  import { classes, moveToolbarFocus, rootAttributes, rootPart } from "@acme/ui-core";

  let {
    label,
    orientation = "horizontal",
    children,
    class: className,
    style,
    ...rest
  }: ToolbarProps = $props();

  let rootEl = $state<HTMLDivElement | null>(null);
</script>

<div
  {...rootAttributes(rest)}
  bind:this={rootEl}
  role="toolbar"
  aria-label={label}
  aria-orientation={orientation}
  data-orientation={orientation}
  class={classes(rootPart("Toolbar"), className)}
  {style}
  onkeydown={(event) => moveToolbarFocus(rootEl, event, orientation)}
>
  {@render children()}
</div>
