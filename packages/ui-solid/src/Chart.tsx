import {
  CHART_PARTS,
  CHART_VIEW_WIDTH,
  type ChartBaseProps,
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
import { For, Show } from "solid-js";
import { useDefaults } from "./Defaults.tsx";
import type { RootProps } from "./root.ts";

export type { ChartColorIndex, ChartSeries, ChartVariant } from "@acme/ui-core";

export type ChartProps = ChartBaseProps & RootProps;

/** Token-driven cross-platform data visualization supporting line, area, bar, pie, and donut charts. */
export function Chart(props: ChartProps) {
  const defaults = useDefaults("Chart");
  const variant = () => props.variant ?? defaults()?.variant ?? "line";
  const height = () => props.height ?? 220;
  const showGrid = () => props.showGrid ?? true;
  const showLegend = () => props.showLegend ?? true;
  const showAxis = () => props.showAxis ?? true;
  const isCircular = () => variant() === "pie" || variant() === "donut";
  const viewW = () => (isCircular() ? height() : CHART_VIEW_WIDTH);
  const domain = () => chartDomain(props.series);
  const padLeft = () => (showAxis() ? 36 : 8);
  const padRight = 12;
  const padTop = 12;
  const padBottom = () => (showAxis() ? 24 : 8);
  const innerW = () => Math.max(1, viewW() - padLeft() - padRight);
  const innerH = () => Math.max(1, height() - padTop - padBottom());
  const bars = () =>
    variant() === "bar"
      ? chartBarRects(
          props.series,
          domain(),
          viewW(),
          height(),
          padLeft(),
          padRight,
          padTop,
          padBottom(),
        )
      : [];
  const slices = () => {
    if (!isCircular()) return [];
    const radius = Math.max(20, height() / 2 - 12);
    return chartPieSlices(
      props.series,
      props.categories,
      viewW() / 2,
      height() / 2,
      radius,
      variant() === "donut" ? radius * 0.55 : 0,
    );
  };

  return (
    <figure
      {...rootAttributes(props)}
      aria-label={props.label}
      data-variant={variant()}
      class={classes(rootPart("Chart"), props.class)}
      style={props.style}
    >
      <svg
        class={CHART_PARTS.svg}
        viewBox={`0 0 ${viewW()} ${height()}`}
        height={height()}
        aria-hidden="true"
      >
        <Show when={!isCircular() && showGrid()}>
          <For each={domain().ticks}>
            {(_tick, idx) => {
              const y = () =>
                padTop + (1 - idx() / Math.max(1, domain().ticks.length - 1)) * innerH();
              return (
                <line
                  class={CHART_PARTS.grid}
                  x1={padLeft()}
                  x2={viewW() - padRight}
                  y1={y()}
                  y2={y()}
                />
              );
            }}
          </For>
        </Show>

        <Show when={!isCircular() && showAxis()}>
          <For each={domain().ticks}>
            {(tick, idx) => {
              const y = () =>
                padTop + (1 - idx() / Math.max(1, domain().ticks.length - 1)) * innerH();
              return (
                <text class={CHART_PARTS.axis} x={padLeft() - 6} y={y() + 4} text-anchor="end">
                  {tick}
                </text>
              );
            }}
          </For>
          <For each={props.categories ?? []}>
            {(cat, idx) => {
              const count = () => (props.categories ?? []).length;
              const x = () =>
                count() === 1
                  ? padLeft() + innerW() / 2
                  : padLeft() + (idx() / (count() - 1)) * innerW();
              return (
                <text class={CHART_PARTS.axis} x={x()} y={height() - 6} text-anchor="middle">
                  {cat}
                </text>
              );
            }}
          </For>
        </Show>

        <Show when={variant() === "area"}>
          <For each={props.series}>
            {(s, idx) => (
              <polygon
                class={CHART_PARTS.area}
                data-color={chartColorIndex(s, idx())}
                points={chartAreaPoints(
                  s.data,
                  domain(),
                  viewW(),
                  height(),
                  padLeft(),
                  padRight,
                  padTop,
                  padBottom(),
                )}
              />
            )}
          </For>
        </Show>

        <Show when={variant() === "line" || variant() === "area"}>
          <For each={props.series}>
            {(s, idx) => (
              <polyline
                class={CHART_PARTS.line}
                data-color={chartColorIndex(s, idx())}
                points={chartLinePoints(
                  s.data,
                  domain(),
                  viewW(),
                  height(),
                  padLeft(),
                  padRight,
                  padTop,
                  padBottom(),
                )}
              />
            )}
          </For>
        </Show>

        <Show when={variant() === "bar"}>
          <For each={bars()}>
            {(bar) => (
              <rect
                class={CHART_PARTS.bar}
                data-color={bar.colorIndex}
                x={bar.x}
                y={bar.y}
                width={bar.width}
                height={bar.height}
              />
            )}
          </For>
        </Show>

        <Show when={isCircular()}>
          <For each={slices()}>
            {(slice) => (
              <path class={CHART_PARTS.slice} data-color={slice.colorIndex} d={slice.path} />
            )}
          </For>
        </Show>
      </svg>

      <Show when={showLegend()}>
        <figcaption class={CHART_PARTS.legend}>
          <Show
            when={isCircular()}
            fallback={
              <For each={props.series}>
                {(s, idx) => (
                  <span class={CHART_PARTS.legendItem}>
                    <span
                      class={CHART_PARTS.legendSwatch}
                      data-color={chartColorIndex(s, idx())}
                      aria-hidden="true"
                    />
                    <span>{s.label}</span>
                  </span>
                )}
              </For>
            }
          >
            <For each={slices()}>
              {(slice) => (
                <span class={CHART_PARTS.legendItem}>
                  <span
                    class={CHART_PARTS.legendSwatch}
                    data-color={slice.colorIndex}
                    aria-hidden="true"
                  />
                  <span>{slice.label}</span>
                </span>
              )}
            </For>
          </Show>
        </figcaption>
      </Show>
    </figure>
  );
}
