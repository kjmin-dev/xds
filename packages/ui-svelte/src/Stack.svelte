<script module lang="ts">
  import type { StackBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  export type { StackAlign, StackGap, StackJustify, StackLayout } from "@acme/ui-core";

  export type StackProps = StackBaseProps &
    RootProps & {
      children: Snippet;
    };
</script>

<script lang="ts">
  import { classes, rootAttributes, rootPart } from "@acme/ui-core";
  import { useDefaults } from "./defaults.svelte.ts";

  let {
    layout: ownLayout,
    gap = "md",
    align = "stretch",
    justify = "start",
    wrap = false,
    children,
    class: className,
    style,
    ...rest
  }: StackProps = $props();

  const defaults = useDefaults("Stack");
  const layout = $derived(ownLayout ?? defaults().layout ?? "vertical");
</script>

<div
  {...rootAttributes(rest)}
  class={classes(rootPart("Stack"), className)}
  {style}
  data-layout={layout}
  data-gap={gap}
  data-align={align}
  data-justify={justify}
  data-wrap={wrap ? "true" : undefined}
>
  {@render children()}
</div>
