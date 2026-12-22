<!--
  @component
  A box that scrolls what it holds, with the design system's scrollbars. With `fadeEdges` the
  content fades at each edge that has more beyond it. It takes the focus, so that the keyboard
  scrolls it.
-->
<script module lang="ts">
  import type { ScrollAreaBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  export type { ScrollOrientation } from "@acme/ui-core";

  export type ScrollAreaProps = ScrollAreaBaseProps &
    RootProps & {
      children: Snippet;
    };
</script>

<script lang="ts">
  import {
    classes,
    followScrollEdges,
    rootAttributes,
    rootPart,
    SCROLL_AREA_PARTS,
  } from "@acme/ui-core";

  let {
    label,
    orientation = "vertical",
    fadeEdges = false,
    maxHeight,
    children,
    class: className,
    style,
    ...rest
  }: ScrollAreaProps = $props();

  let viewport = $state<HTMLDivElement>();
  $effect(() => (viewport && fadeEdges ? followScrollEdges(viewport) : undefined));
  const mergedStyle = $derived(
    maxHeight !== undefined
      ? style
        ? `max-height:${maxHeight}px;${style}`
        : `max-height:${maxHeight}px`
      : style,
  );
</script>

<div
  {...rootAttributes(rest)}
  class={classes(rootPart("ScrollArea"), className)}
  style={mergedStyle}
  data-orientation={orientation}
  data-fade-edges={fadeEdges ? "true" : undefined}
>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (a region that scrolls has to take the focus for the keyboard to scroll it) -->
  <div
    bind:this={viewport}
    role="region"
    aria-label={label}
    tabindex="0"
    class={SCROLL_AREA_PARTS.viewport}
  >
    <div class={SCROLL_AREA_PARTS.content}>{@render children()}</div>
  </div>
</div>
