import {
  CHART_PARTS,
  type ChartBaseProps,
  type ChartLayout,
  classes,
  layOutChart,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { useDefaults } from "./Defaults.tsx";
import type { RootProps } from "./root.ts";

export type { ChartColorIndex, ChartSeries, ChartVariant } from "@acme/ui-core";

export type ChartProps = ChartBaseProps & RootProps;

/**
 * Values as lines, areas, bars, or the slices of a pie or a donut. Bars and areas start at zero,
 * and a negative value goes down from it.
 */
export function Chart(props: ChartProps) {
  const defaults = useDefaults("Chart");
  const { label, showLegend = true, className, style } = props;
  const variant = props.variant ?? defaults.variant ?? "line";
  const chart = layOutChart({ ...props, variant });
  const { left, right, zero } = chart;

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
        viewBox={`0 0 ${chart.width} ${chart.height}`}
        height={chart.height}
        data-round={chart.round ? "" : undefined}
        aria-hidden="true"
      >
        {chart.grid.map((y) => (
          <line key={y} className={CHART_PARTS.grid} x1={left} x2={right} y1={y} y2={y} />
        ))}
        {chart.ticks.map(({ x, y, label }) => (
          <text
            key={y}
            className={CHART_PARTS.tick}
            x={x}
            y={y}
            style={{ transformOrigin: `${x}px 0` }}
          >
            {label}
          </text>
        ))}
        {chart.categories.map(({ key, x, y, label }) => (
          <text
            key={key}
            className={CHART_PARTS.category}
            x={x}
            y={y}
            style={{ transformOrigin: `${x}px 0` }}
          >
            {label}
          </text>
        ))}
        {chart.areas.map(({ key, color, d }) => (
          <path key={key} className={CHART_PARTS.area} data-color={color} d={d} />
        ))}
        {chart.bars.map(({ key, color, ...box }) => (
          <rect key={key} className={CHART_PARTS.bar} data-color={color} {...box} />
        ))}
        {/* Over the bars and the areas, which start at it. */}
        {zero !== undefined && (
          <line className={CHART_PARTS.zero} x1={left} x2={right} y1={zero} y2={zero} />
        )}
        {chart.lines.map(({ key, color, d }) => (
          <path key={key} className={CHART_PARTS.line} data-color={color} d={d} />
        ))}
        {chart.slices.map(({ key, color, d }) => (
          <path key={key} className={CHART_PARTS.slice} data-color={color} d={d} />
        ))}
      </svg>
      <ChartTable table={chart.table} label={label} />
      {showLegend && (
        // The table names the series too, beside their values.
        <figcaption className={CHART_PARTS.legend} aria-hidden="true">
          {chart.legend.map(({ key, color, label }) => (
            <span key={key} className={CHART_PARTS.legendItem}>
              <span className={CHART_PARTS.legendSwatch} data-color={color} />
              <span>{label}</span>
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}

/** The values, for assistive technology, which cannot read the drawing. */
function ChartTable({ table, label }: { table: ChartLayout["table"]; label: string }) {
  return (
    <div className={classes(CHART_PARTS.table, "sr-only")}>
      <table aria-label={label}>
        <thead>
          <tr>
            {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- the corner of the table, which heads nothing */}
            <td />
            {table.columns.map((column) => (
              <th key={column.key} scope="col">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              {row.values.map((value, index) => (
                <td key={table.columns[index]?.key}>{value}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
