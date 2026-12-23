<script module lang="ts">
  import type { ChartBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { ChartColorIndex, ChartSeries, ChartVariant } from "@acme/ui-core";

  export type ChartProps = ChartBaseProps & RootProps;
</script>

<!--
  @component
  Values as lines, areas, bars, or the slices of a pie or a donut. Bars and areas start at zero,
  and a negative value goes down from it.
-->
<script lang="ts">
  import { CHART_PARTS, classes, layOutChart, rootAttributes, rootPart } from "@acme/ui-core";
  import { useDefaults } from "./defaults.svelte.ts";

  let {
    label,
    variant: ownVariant,
    series,
    categories,
    height,
    showGrid,
    showLegend = true,
    showAxis,
    class: className,
    style,
    ...rest
  }: ChartProps = $props();

  const defaults = useDefaults("Chart");
  const variant = $derived(ownVariant ?? defaults().variant ?? "line");
  const chart = $derived(layOutChart({ variant, series, categories, height, showGrid, showAxis }));
</script>

<figure
  {...rootAttributes(rest)}
  aria-label={label}
  data-variant={variant}
  class={classes(rootPart("Chart"), className)}
  {style}
>
  <svg
    class={CHART_PARTS.svg}
    viewBox={`0 0 ${chart.width} ${chart.height}`}
    height={chart.height}
    data-round={chart.round ? "" : undefined}
    aria-hidden="true"
  >
    {#each chart.grid as y (y)}
      <line class={CHART_PARTS.grid} x1={chart.left} x2={chart.right} y1={y} y2={y} />
    {/each}
    {#each chart.ticks as { x, y, label } (y)}
      <text class={CHART_PARTS.tick} {x} {y} style:transform-origin="{x}px 0">{label}</text>
    {/each}
    {#each chart.categories as { key, x, y, label } (key)}
      <text class={CHART_PARTS.category} {x} {y} style:transform-origin="{x}px 0">{label}</text>
    {/each}
    {#each chart.areas as { key, color, d } (key)}
      <path class={CHART_PARTS.area} data-color={color} {d} />
    {/each}
    {#each chart.bars as { key, color, x, y, width, height } (key)}
      <rect class={CHART_PARTS.bar} data-color={color} {x} {y} {width} {height} />
    {/each}
    <!-- Over the bars and the areas, which start at it. -->
    {#if chart.zero !== undefined}
      <line
        class={CHART_PARTS.zero}
        x1={chart.left}
        x2={chart.right}
        y1={chart.zero}
        y2={chart.zero}
      />
    {/if}
    {#each chart.lines as { key, color, d } (key)}
      <path class={CHART_PARTS.line} data-color={color} {d} />
    {/each}
    {#each chart.slices as { key, color, d } (key)}
      <path class={CHART_PARTS.slice} data-color={color} {d} />
    {/each}
  </svg>
  <!-- The values, for assistive technology, which cannot read the drawing. -->
  <div class={classes(CHART_PARTS.table, "sr-only")}>
    <table aria-label={label}>
      <thead>
        <tr>
          <td></td>
          {#each chart.table.columns as column (column.key)}
            <th scope="col">{column.label}</th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each chart.table.rows as row (row.key)}
          <tr>
            <th scope="row">{row.label}</th>
            {#each row.values as value, index (index)}
              <td>{value}</td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  {#if showLegend}
    <!-- The table names the series too, beside their values. -->
    <figcaption class={CHART_PARTS.legend} aria-hidden="true">
      {#each chart.legend as { key, color, label } (key)}
        <span class={CHART_PARTS.legendItem}>
          <span class={CHART_PARTS.legendSwatch} data-color={color}></span>
          <span>{label}</span>
        </span>
      {/each}
    </figcaption>
  {/if}
</figure>
