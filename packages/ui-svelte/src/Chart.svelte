<script module lang="ts">
  import type { ChartBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { ChartColorIndex, ChartSeries, ChartVariant } from "@acme/ui-core";

  export type ChartProps = ChartBaseProps & RootProps;
</script>

<script lang="ts">
  import {
    CHART_PARTS,
    CHART_VIEW_WIDTH,
    chartAreaPoints,
    chartBarRects,
    chartColorIndex,
    chartDomain,
    chartLinePoints,
    chartPieSlices,
    classes,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";
  import { useDefaults } from "./defaults.svelte.ts";

  const props: ChartProps = $props();
  const defaults = useDefaults("Chart");

  const variant = $derived(props.variant ?? defaults().variant ?? "line");
  const height = $derived(props.height ?? 220);
  const showGrid = $derived(props.showGrid ?? true);
  const showLegend = $derived(props.showLegend ?? true);
  const showAxis = $derived(props.showAxis ?? true);
  const isCircular = $derived(variant === "pie" || variant === "donut");
  const viewW = $derived(isCircular ? height : CHART_VIEW_WIDTH);
  const domain = $derived(chartDomain(props.series));
  const padLeft = $derived(showAxis ? 36 : 8);
  const padRight = 12;
  const padTop = 12;
  const padBottom = $derived(showAxis ? 24 : 8);
  const innerW = $derived(Math.max(1, viewW - padLeft - padRight));
  const innerH = $derived(Math.max(1, height - padTop - padBottom));
  const bars = $derived(
    variant === "bar"
      ? chartBarRects(props.series, domain, viewW, height, padLeft, padRight, padTop, padBottom)
      : [],
  );
  const slices = $derived.by(() => {
    if (!isCircular) return [];
    const radius = Math.max(20, height / 2 - 12);
    return chartPieSlices(
      props.series,
      props.categories,
      viewW / 2,
      height / 2,
      radius,
      variant === "donut" ? radius * 0.55 : 0,
    );
  });
  const root = $derived(rootAttributes(props));
</script>

<figure
  {...root}
  aria-label={props.label}
  data-variant={variant}
  class={classes(rootPart("Chart"), props.class)}
  style={props.style}
>
  <svg class={CHART_PARTS.svg} viewBox={`0 0 ${viewW} ${height}`} {height} aria-hidden="true">
    {#if !isCircular && showGrid}
      {#each domain.ticks as _tick, idx (idx)}
        {@const y = padTop + (1 - idx / Math.max(1, domain.ticks.length - 1)) * innerH}
        <line class={CHART_PARTS.grid} x1={padLeft} x2={viewW - padRight} y1={y} y2={y} />
      {/each}
    {/if}

    {#if !isCircular && showAxis}
      {#each domain.ticks as tick, idx (idx)}
        {@const y = padTop + (1 - idx / Math.max(1, domain.ticks.length - 1)) * innerH}
        <text class={CHART_PARTS.axis} x={padLeft - 6} y={y + 4} text-anchor="end">{tick}</text>
      {/each}
      {#each props.categories ?? [] as cat, idx (idx)}
        {@const count = (props.categories ?? []).length}
        {@const x = count === 1 ? padLeft + innerW / 2 : padLeft + (idx / (count - 1)) * innerW}
        <text class={CHART_PARTS.axis} {x} y={height - 6} text-anchor="middle">{cat}</text>
      {/each}
    {/if}

    {#if variant === "area"}
      {#each props.series as s, idx (s.id)}
        <polygon
          class={CHART_PARTS.area}
          data-color={chartColorIndex(s, idx)}
          points={chartAreaPoints(
            s.data,
            domain,
            viewW,
            height,
            padLeft,
            padRight,
            padTop,
            padBottom,
          )}
        />
      {/each}
    {/if}

    {#if variant === "line" || variant === "area"}
      {#each props.series as s, idx (s.id)}
        <polyline
          class={CHART_PARTS.line}
          data-color={chartColorIndex(s, idx)}
          points={chartLinePoints(
            s.data,
            domain,
            viewW,
            height,
            padLeft,
            padRight,
            padTop,
            padBottom,
          )}
        />
      {/each}
    {/if}

    {#if variant === "bar"}
      {#each bars as bar (`${bar.seriesIndex}-${bar.valueIndex}`)}
        <rect
          class={CHART_PARTS.bar}
          data-color={bar.colorIndex}
          x={bar.x}
          y={bar.y}
          width={bar.width}
          height={bar.height}
        />
      {/each}
    {/if}

    {#if isCircular}
      {#each slices as slice, idx (idx)}
        <path class={CHART_PARTS.slice} data-color={slice.colorIndex} d={slice.path} />
      {/each}
    {/if}
  </svg>

  {#if showLegend}
    <figcaption class={CHART_PARTS.legend}>
      {#if isCircular}
        {#each slices as slice, idx (idx)}
          <span class={CHART_PARTS.legendItem}>
            <span class={CHART_PARTS.legendSwatch} data-color={slice.colorIndex} aria-hidden="true"
            ></span>
            <span>{slice.label}</span>
          </span>
        {/each}
      {:else}
        {#each props.series as s, idx (s.id)}
          <span class={CHART_PARTS.legendItem}>
            <span
              class={CHART_PARTS.legendSwatch}
              data-color={chartColorIndex(s, idx)}
              aria-hidden="true"
            ></span>
            <span>{s.label}</span>
          </span>
        {/each}
      {/if}
    </figcaption>
  {/if}
</figure>
