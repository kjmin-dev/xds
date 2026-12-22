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
import { useDefaults } from "./Defaults.tsx";
import type { RootProps } from "./root.ts";

export type { ChartColorIndex, ChartSeries, ChartVariant } from "@acme/ui-core";

export type ChartProps = ChartBaseProps & RootProps;

/** Token-driven cross-platform data visualization supporting line, area, bar, pie, and donut charts. */
export function Chart(props: ChartProps) {
  const defaults = useDefaults("Chart");
  const {
    label,
    series,
    categories,
    height = 220,
    showGrid = true,
    showLegend = true,
    showAxis = true,
    className,
    style,
  } = props;
  const variant = props.variant ?? defaults?.variant ?? "line";

  const isCircular = variant === "pie" || variant === "donut";
  const viewW = isCircular ? height : CHART_VIEW_WIDTH;
  const domain = chartDomain(series);
  const padLeft = showAxis ? 36 : 8;
  const padRight = 12;
  const padTop = 12;
  const padBottom = showAxis ? 24 : 8;
  const innerW = Math.max(1, viewW - padLeft - padRight);
  const innerH = Math.max(1, height - padTop - padBottom);
  const bars =
    variant === "bar"
      ? chartBarRects(series, domain, viewW, height, padLeft, padRight, padTop, padBottom)
      : [];
  const radius = Math.max(20, height / 2 - 12);
  const slices = isCircular
    ? chartPieSlices(
        series,
        categories,
        viewW / 2,
        height / 2,
        radius,
        variant === "donut" ? radius * 0.55 : 0,
      )
    : [];

  return (
    <figure
      {...rootAttributes(props)}
      aria-label={label}
      data-variant={variant}
      className={classes(rootPart("Chart"), className)}
      style={style}
    >
      <svg
        className={CHART_PARTS.svg}
        viewBox={`0 0 ${viewW} ${height}`}
        height={height}
        aria-hidden="true"
      >
        {!isCircular &&
          showGrid &&
          domain.ticks.map((tick, idx) => {
            const y = padTop + (1 - idx / Math.max(1, domain.ticks.length - 1)) * innerH;
            return (
              <line
                key={idx}
                className={CHART_PARTS.grid}
                x1={padLeft}
                x2={viewW - padRight}
                y1={y}
                y2={y}
              />
            );
          })}

        {!isCircular &&
          showAxis &&
          domain.ticks.map((tick, idx) => {
            const y = padTop + (1 - idx / Math.max(1, domain.ticks.length - 1)) * innerH;
            return (
              <text
                key={`y-${idx}`}
                className={CHART_PARTS.axis}
                x={padLeft - 6}
                y={y + 4}
                textAnchor="end"
              >
                {tick}
              </text>
            );
          })}

        {!isCircular &&
          showAxis &&
          categories &&
          categories.map((cat, idx) => {
            const x =
              categories.length === 1
                ? padLeft + innerW / 2
                : padLeft + (idx / (categories.length - 1)) * innerW;
            return (
              <text
                key={`x-${idx}`}
                className={CHART_PARTS.axis}
                x={x}
                y={height - 6}
                textAnchor="middle"
              >
                {cat}
              </text>
            );
          })}

        {variant === "area" &&
          series.map((s, idx) => (
            <polygon
              key={`area-${s.id}`}
              className={CHART_PARTS.area}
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
          ))}

        {(variant === "line" || variant === "area") &&
          series.map((s, idx) => (
            <polyline
              key={`line-${s.id}`}
              className={CHART_PARTS.line}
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
          ))}

        {variant === "bar" &&
          bars.map((bar) => (
            <rect
              key={`bar-${bar.seriesIndex}-${bar.valueIndex}`}
              className={CHART_PARTS.bar}
              data-color={bar.colorIndex}
              x={bar.x}
              y={bar.y}
              width={bar.width}
              height={bar.height}
            />
          ))}

        {isCircular &&
          slices.map((slice, idx) => (
            <path
              key={`slice-${idx}`}
              className={CHART_PARTS.slice}
              data-color={slice.colorIndex}
              d={slice.path}
            />
          ))}
      </svg>

      {showLegend && (
        <figcaption className={CHART_PARTS.legend}>
          {isCircular
            ? slices.map((slice, idx) => (
                <span key={idx} className={CHART_PARTS.legendItem}>
                  <span
                    className={CHART_PARTS.legendSwatch}
                    data-color={slice.colorIndex}
                    aria-hidden="true"
                  />
                  <span>{slice.label}</span>
                </span>
              ))
            : series.map((s, idx) => (
                <span key={s.id} className={CHART_PARTS.legendItem}>
                  <span
                    className={CHART_PARTS.legendSwatch}
                    data-color={chartColorIndex(s, idx)}
                    aria-hidden="true"
                  />
                  <span>{s.label}</span>
                </span>
              ))}
        </figcaption>
      )}
    </figure>
  );
}
