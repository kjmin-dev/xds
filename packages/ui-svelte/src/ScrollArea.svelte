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
  import { classes, rootAttributes, rootPart, SCROLL_AREA_PARTS } from "@acme/ui-core";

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

  const mergedStyle = $derived(
    maxHeight !== undefined
      ? style
        ? `max-height:${maxHeight}px;${style}`
        : `max-height:${maxHeight}px`
      : style,
  );
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
  {...rootAttributes(rest)}
  role="region"
  aria-label={label}
  tabindex={0}
  class={classes(rootPart("ScrollArea"), className)}
  style={mergedStyle}
  data-orientation={orientation}
  data-fade-edges={fadeEdges ? "true" : undefined}
>
  <div class={SCROLL_AREA_PARTS.viewport}>
    {@render children()}
  </div>
</div>
