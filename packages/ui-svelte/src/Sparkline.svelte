<script module lang="ts">
  import type { SparklineBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { SparklineTone, SparklineVariant } from "@acme/ui-core";

  export type SparklineProps = SparklineBaseProps & RootProps;
</script>

<script lang="ts">
  import {
    classes,
    rootAttributes,
    rootPart,
    SPARKLINE_PARTS,
    sparklineBars,
    sparklinePoints,
  } from "@acme/ui-core";

  let {
    data,
    label,
    variant = "line",
    tone = "accent",
    width = 96,
    height = 28,
    class: className,
    style,
    ...rest
  }: SparklineProps = $props();

  const points = $derived(sparklinePoints(data, width, height));
  const bars = $derived(sparklineBars(data, width, height));
</script>

<svg
  {...rootAttributes(rest)}
  role="img"
  aria-label={label}
  {width}
  {height}
  viewBox={`0 0 ${width} ${height}`}
  class={classes(
    rootPart("Sparkline"),
    SPARKLINE_PARTS.root,
    `${SPARKLINE_PARTS.root}--${tone}`,
    className,
  )}
  {style}
>
  {#if variant === "bar"}
    {#each bars as bar, index (index)}
      <rect
        x={bar.x}
        y={bar.y}
        width={bar.width}
        height={bar.height}
        rx={1}
        class={SPARKLINE_PARTS.bar}
      />
    {/each}
  {:else}
    <polyline {points} class={SPARKLINE_PARTS.line} />
  {/if}
</svg>
