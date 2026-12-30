import {
  CHART_PARTS,
  type ChartBaseProps,
  type ChartLayout,
  classes,
  layOutChart,
  rootPart,
} from "@acme/ui-core";
import { createMemo, For, Show } from "solid-js";
import { useDefaults } from "./Defaults.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { ChartColorIndex, ChartSeries, ChartVariant } from "@acme/ui-core";

export type ChartProps = ChartBaseProps & RootProps;

const ROOT = rootPart("Chart");

/**
 * Values as lines, areas, bars, or the slices of a pie or a donut. Bars and areas start at zero,
 * and a negative value goes down from it.
 */
export function Chart(props: ChartProps) {
  const defaults = useDefaults("Chart");
  const variant = () => props.variant ?? defaults().variant ?? "line";
  const chart = createMemo(() =>
    layOutChart({
      variant: variant(),
      series: props.series,
      categories: props.categories,
      height: props.height,
      showGrid: props.showGrid,
      showAxis: props.showAxis,
    }),
  );

  return (
    <figure
      {...rootAttributes(props)}
      aria-label={props.label}
      data-variant={variant()}
      class={classes(ROOT, props.class)}
      style={props.style}
    >
      <svg
        class={CHART_PARTS.svg}
        viewBox={`0 0 ${chart().width} ${chart().height}`}
        height={chart().height}
        data-round={chart().round ? "" : undefined}
        aria-hidden="true"
      >
        <For each={chart().grid}>
          {(y) => (
            <line class={CHART_PARTS.grid} x1={chart().left} x2={chart().right} y1={y} y2={y} />
          )}
        </For>
        <For each={chart().ticks}>
          {({ x, y, label }) => (
            <text class={CHART_PARTS.tick} x={x} y={y} style={{ "transform-origin": `${x}px 0` }}>
              {label}
            </text>
          )}
        </For>
        <For each={chart().categories}>
          {({ x, y, label }) => (
            <text
              class={CHART_PARTS.category}
              x={x}
              y={y}
              style={{ "transform-origin": `${x}px 0` }}
            >
              {label}
            </text>
          )}
        </For>
        <For each={chart().areas}>
          {({ color, d }) => <path class={CHART_PARTS.area} data-color={color} d={d} />}
        </For>
        <For each={chart().bars}>
          {({ color, x, y, width, height }) => (
            <rect
              class={CHART_PARTS.bar}
              data-color={color}
              x={x}
              y={y}
              width={width}
              height={height}
            />
          )}
        </For>
        {/* Over the bars and the areas, which start at it. */}
        <Show when={chart().zero !== undefined}>
          <line
            class={CHART_PARTS.zero}
            x1={chart().left}
            x2={chart().right}
            y1={chart().zero}
            y2={chart().zero}
          />
        </Show>
        <For each={chart().lines}>
          {({ color, d }) => <path class={CHART_PARTS.line} data-color={color} d={d} />}
        </For>
        <For each={chart().slices}>
          {({ color, d }) => <path class={CHART_PARTS.slice} data-color={color} d={d} />}
        </For>
      </svg>
      <ChartTable table={chart().table} label={props.label} />
      <Show when={props.showLegend ?? true}>
        {/* The table names the series too, beside their values. */}
        <figcaption class={CHART_PARTS.legend} aria-hidden="true">
          <For each={chart().legend}>
            {({ color, label }) => (
              <span class={CHART_PARTS.legendItem}>
                <span class={CHART_PARTS.legendSwatch} data-color={color} />
                <span>{label}</span>
              </span>
            )}
          </For>
        </figcaption>
      </Show>
    </figure>
  );
}

/** The values, for assistive technology, which cannot read the drawing. */
function ChartTable(props: { table: ChartLayout["table"]; label: string }) {
  return (
    <div class={classes(CHART_PARTS.table, "sr-only")}>
      <table aria-label={props.label}>
        <thead>
          <tr>
            {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- the corner of the table, which heads nothing */}
            <td />
            <For each={props.table.columns}>{({ label }) => <th scope="col">{label}</th>}</For>
          </tr>
        </thead>
        <tbody>
          <For each={props.table.rows}>
            {({ label, values }) => (
              <tr>
                <th scope="row">{label}</th>
                <For each={values}>{(value) => <td>{value}</td>}</For>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </div>
  );
}
