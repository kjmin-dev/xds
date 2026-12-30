import { border, space, typography } from "@acme/tokens";
import { extent } from "./extent.ts";

export type ChartVariant = "line" | "area" | "bar" | "pie" | "donut";
export type ChartColorIndex = 1 | 2 | 3 | 4 | 5 | 6;

export type ChartSeries = {
  /** Stable identifier for the series. */
  id: string;
  /** Human-readable series name shown in the legend. */
  label: string;
  /** Ordered numeric values for this series. */
  data: readonly number[];
  /**
   * The chart color of the series, from 1 to 6: that of its place among the series unless set. The
   * slices of a pie or a donut take the colors from this one on.
   */
  colorIndex?: number;
};

/** Chart's props in every framework. */
export type ChartBaseProps = {
  /** Accessible name describing the chart. */
  label: string;
  /** Chart type. Defaults to `"line"`. */
  variant?: ChartVariant;
  /** Data series to plot. */
  series: readonly ChartSeries[];
  /** What the values are of, in their order: the labels along the axis, or of a pie's slices. */
  categories?: readonly string[];
  /** Chart drawing area height in pixels. Defaults to `220`. */
  height?: number;
  /** Draws horizontal reference grid lines on cartesian charts. Defaults to `true`. */
  showGrid?: boolean;
  /** Displays the series legend below the chart. Defaults to `true`. */
  showLegend?: boolean;
  /** Displays axis tick labels on cartesian charts. Defaults to `true`. */
  showAxis?: boolean;
};

/** The width a chart is drawn in, which the page then scales. */
const CHART_VIEW_WIDTH = 480;

/** How many colors a chart has before they come round again. */
const COLORS = 6;

/** The color of a series, from 1: the one it asks for, or that of its place among the others. */
export function chartColorIndex(colorIndex: number | undefined, place: number): ChartColorIndex {
  const wanted = colorIndex === undefined ? place : Math.round(colorIndex) - 1;
  return ((((wanted % COLORS) + COLORS) % COLORS) + 1) as ChartColorIndex;
}

/** The values a chart spans, and those its lines and labels are at. */
export type ChartScale = {
  readonly min: number;
  readonly max: number;
  readonly ticks: readonly number[];
};

/**
 * The round number at or above `rough`: 1, 2, 2.5 or 5 times a power of ten. The labels have two
 * decimals, so it has no more: labels of finer steps would be wrong, or the same.
 */
function roundStep(rough: number): number {
  const power = 10 ** Math.max(-2, Math.floor(Math.log10(rough)));
  const steps = power < 0.1 ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10];
  return (steps.find((times) => times * power >= rough * 0.999) ?? 10) * power;
}

/**
 * Whether a line over these values would look flat on a scale from zero: they are all on one side
 * of it, and less than a sixth of the way to the furthest apart, as spreadsheets have it.
 */
function looksFlatFromZero(low: number, high: number): boolean {
  const furthest = Math.max(Math.abs(low), Math.abs(high));
  return low * high > 0 && high > low && high - low < furthest / 6;
}

/**
 * A scale of whole steps that holds every value. It holds zero too, from which bars and areas
 * start; `line` leaves zero out where the line would look flat from there.
 */
export function chartScale(series: readonly Pick<ChartSeries, "data">[], line = false): ChartScale {
  const values = series.flatMap(({ data }) => data.filter(Number.isFinite));
  let [low, high] = extent(values);
  if (!line || !looksFlatFromZero(low, high)) [low, high] = [Math.min(0, low), Math.max(0, high)];
  if (low === high) return { min: 0, max: 1, ticks: [0, 1] };
  const step = roundStep((high - low) / 3);
  const first = Math.floor(low / step + 1e-9);
  const last = Math.ceil(high / step - 1e-9);
  // Each from its own multiple: added up, tenths would drift.
  const at = (n: number) => Number((n * step).toPrecision(12));
  const ticks = Array.from({ length: last - first + 1 }, (_, n) => at(first + n));
  return { min: at(first), max: at(last), ticks };
}

/** Where a chart draws its values: inside its labels. */
export type ChartPlot = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
};

export function chartValueY(value: number, { min, max }: ChartScale, plot: ChartPlot): number {
  return plot.top + (1 - (value - min) / (max - min)) * plot.height;
}

/**
 * The middle of a place along the axis, where its category's label, a line's point and the middle
 * of its bars are. The stylesheet mirrors the drawing in a right-to-left layout.
 */
export function chartPlaceX(index: number, count: number, plot: ChartPlot): number {
  return plot.left + ((index + 0.5) / count) * plot.width;
}

type Point = { readonly x: number; readonly y: number };

const round = (value: number) => Math.round(value * 100) / 100;

/** The points of a line, in runs: a value that is no number leaves a gap in it. */
export function chartRuns(
  data: readonly number[],
  count: number,
  scale: ChartScale,
  plot: ChartPlot,
): Point[][] {
  const runs: Point[][] = [];
  let run: Point[] = [];
  data.forEach((value, index) => {
    if (!Number.isFinite(value)) {
      run = [];
      return;
    }
    if (run.length === 0) runs.push(run);
    run.push({
      x: round(chartPlaceX(index, count, plot)),
      y: round(chartValueY(value, scale, plot)),
    });
  });
  return runs;
}

const path = (points: readonly Point[]) => `M ${points.map(({ x, y }) => `${x} ${y}`).join(" L ")}`;

/** A run of a line. One value alone is a line of no length, which its round ends make a dot. */
const linePath = (run: readonly Point[]) => (run.length === 1 ? `${path(run)} h 0` : path(run));

/** The outline of the area between a run of a line and zero. */
export function chartAreaPath(run: readonly Point[], zeroY: number): string {
  const first = run[0];
  const last = run.at(-1);
  if (!first || !last) return "";
  const zero = round(zeroY);
  return `${path([{ x: first.x, y: zero }, ...run, { x: last.x, y: zero }])} Z`;
}

export type ChartBar = {
  readonly key: string;
  readonly color: ChartColorIndex;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

/**
 * The bars of a chart, a group for each place with its middle where the place's is. A bar goes
 * from zero to its value, up or down. A zero has none, nor has a value that is no number.
 */
export function chartBars(
  series: readonly ChartSeries[],
  count: number,
  scale: ChartScale,
  plot: ChartPlot,
): ChartBar[] {
  if (count === 0 || series.length === 0) return [];
  const place = plot.width / count;
  const gap = series.length > 1 ? Math.min(2, place * 0.05) : 0;
  const width = (place * 0.75 - gap * (series.length - 1)) / series.length;
  const group = width * series.length + gap * (series.length - 1);
  const zero = chartValueY(0, scale, plot);
  return series.flatMap(({ id, data, colorIndex }, at) =>
    data.flatMap((value, index) => {
      if (!Number.isFinite(value) || value === 0) return [];
      const y = chartValueY(value, scale, plot);
      return [
        {
          key: `${id} ${index}`,
          color: chartColorIndex(colorIndex, at),
          x: round(chartPlaceX(index, count, plot) - group / 2 + at * (width + gap)),
          y: round(Math.min(y, zero)),
          width: round(width),
          height: round(Math.abs(y - zero)),
        },
      ];
    }),
  );
}

/**
 * The slices of a pie of `data`, clockwise from the top, with a hole of radius `inner` for a donut.
 * A slice has a size, so zero, a negative value and one that is no number have none.
 */
export function chartSlices(
  data: readonly number[],
  center: Point,
  outer: number,
  inner: number,
): { index: number; d: string }[] {
  const sized = data.map((value) => (Number.isFinite(value) && value > 0 ? value : 0));
  const total = sized.reduce((sum, value) => sum + value, 0);
  const at = (radius: number, angle: number) =>
    `${round(center.x + radius * Math.cos(angle))} ${round(center.y + radius * Math.sin(angle))}`;
  let start = -Math.PI / 2;
  return sized.flatMap((value, index) => {
    if (value === 0) return [];
    // An arc that ends where it starts is not drawn, so a single slice stops just short.
    const sweep = Math.min(Math.PI * 1.9999, (value / total) * Math.PI * 2);
    const end = start + sweep;
    const large = sweep > Math.PI ? 1 : 0;
    const d =
      inner > 0
        ? `M ${at(outer, start)} A ${outer} ${outer} 0 ${large} 1 ${at(outer, end)} ` +
          `L ${at(inner, end)} A ${inner} ${inner} 0 ${large} 0 ${at(inner, start)} Z`
        : `M ${center.x} ${center.y} L ${at(outer, start)} ` +
          `A ${outer} ${outer} 0 ${large} 1 ${at(outer, end)} Z`;
    start = end;
    return [{ index, d }];
  });
}

/** Of how many categories one is labelled, so that labels this wide do not run together. */
export function chartLabelEvery(labelWidth: number, count: number, plotWidth: number): number {
  if (count === 0) return 1;
  return Math.max(1, Math.ceil(labelWidth / (plotWidth / count)));
}

/** Numbers in the page's language, as the date pickers write their days, and in English on a server. */
function numberFormat(): Intl.NumberFormat {
  const locale = typeof navigator === "undefined" ? "en-US" : navigator.language;
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
}

/** A series, or a slice of a pie, with what the legend calls it. */
export type ChartKey = {
  readonly key: string;
  readonly color: ChartColorIndex;
  readonly label: string;
};

/** Everything a chart draws, in the units of its `viewBox`, and says. */
export type ChartLayout = {
  readonly width: number;
  readonly height: number;
  /** Whether it is a pie or a donut, which has no axes. */
  readonly round: boolean;
  /** The left and right ends of the lines across the plot. */
  readonly left: number;
  readonly right: number;
  /** Where zero is, for a chart with axes whose scale holds it. */
  readonly zero: number | undefined;
  readonly grid: readonly number[];
  readonly ticks: readonly { readonly x: number; readonly y: number; readonly label: string }[];
  readonly categories: readonly {
    readonly key: number;
    readonly x: number;
    readonly y: number;
    readonly label: string;
  }[];
  readonly areas: readonly ChartShape[];
  readonly lines: readonly ChartShape[];
  readonly bars: readonly ChartBar[];
  readonly slices: readonly ChartShape[];
  readonly legend: readonly ChartKey[];
  /** The values as a table: a column for each series, and a row for each category. */
  readonly table: {
    readonly columns: readonly { readonly key: string; readonly label: string }[];
    readonly rows: readonly {
      readonly key: number;
      readonly label: string;
      readonly values: readonly string[];
    }[];
  };
};

export type ChartShape = {
  readonly key: string;
  readonly color: ChartColorIndex;
  readonly d: string;
};

/** The size of the labels along the axes, and about how wide a character of them is. */
const TEXT = typography.footnote.fontSize;
const CHARACTER = TEXT * 0.65;

const widthOf = (words: readonly string[]) =>
  Math.max(0, ...words.map((word) => word.length)) * CHARACTER;

export function layOutChart({
  variant = "line",
  series,
  categories = [],
  height = 220,
  showGrid = true,
  showAxis = true,
}: Omit<ChartBaseProps, "label" | "showLegend">): ChartLayout {
  const format = numberFormat();
  const isRound = variant === "pie" || variant === "donut";
  const first = series[0];
  // A pie is of one series: the others have no place in it.
  const drawn = isRound ? series.slice(0, 1) : series;
  const count = Math.max(categories.length, ...drawn.map(({ data }) => data.length), 0);
  // A place without a category is called by its number.
  const places = Array.from({ length: count }, (_, index) => categories[index] ?? `${index + 1}`);
  const table = {
    columns: drawn.map(({ id, label }) => ({ key: id, label })),
    rows: places.map((label, index) => ({
      key: index,
      label,
      values: drawn.map(({ data }) => {
        const value = data[index];
        return value !== undefined && Number.isFinite(value) ? format.format(value) : "–";
      }),
    })),
  };

  if (isRound) {
    const outer = Math.max(1, height / 2 - border.width.thick);
    const color = (index: number) => chartColorIndex((first?.colorIndex ?? 1) + index, index);
    return {
      width: height,
      height,
      round: true,
      left: 0,
      right: height,
      zero: undefined,
      grid: [],
      ticks: [],
      categories: [],
      areas: [],
      lines: [],
      bars: [],
      slices: chartSlices(
        first?.data ?? [],
        { x: height / 2, y: height / 2 },
        outer,
        variant === "donut" ? outer * 0.55 : 0,
      ).map(({ index, d }) => ({ key: String(index), color: color(index), d })),
      legend: places.map((label, index) => ({ key: String(index), color: color(index), label })),
      table,
    };
  }

  const width = CHART_VIEW_WIDTH;
  const scale = chartScale(series, variant === "line");
  const names = scale.ticks.map((tick) => format.format(tick));
  const gutter = showAxis ? widthOf(names) + space[2] : 0;
  // Half a line above the highest value, whose label is centered on it.
  const top = TEXT / 2 + border.width.thick;
  const plot = {
    left: gutter,
    top,
    width: Math.max(1, width - gutter),
    height: Math.max(1, height - top - (showAxis ? TEXT + space[3] : border.width.thick)),
  };
  const holdsZero = scale.min <= 0 && scale.max >= 0;
  const zero = chartValueY(0, scale, plot);
  const isLine = variant === "line" || variant === "area";
  const runs = isLine
    ? series.flatMap(({ id, data, colorIndex }, at) =>
        chartRuns(data, count, scale, plot).map((run, part) => ({
          key: `${id} ${part}`,
          color: chartColorIndex(colorIndex, at),
          run,
        })),
      )
    : [];
  const every = chartLabelEvery(widthOf(categories) + space[1], count, plot.width);
  return {
    width,
    height,
    round: false,
    left: round(plot.left),
    right: width,
    zero: holdsZero ? round(zero) : undefined,
    // The line at zero is drawn on its own.
    grid: showGrid
      ? scale.ticks
          .filter((tick) => tick !== 0)
          .map((tick) => round(chartValueY(tick, scale, plot)))
      : [],
    ticks: showAxis
      ? scale.ticks.map((tick, index) => ({
          x: round(gutter - space[2]),
          // Digits stand on the baseline and are about seven tenths of the size tall.
          y: round(chartValueY(tick, scale, plot) + TEXT * 0.35),
          label: names[index] ?? "",
        }))
      : [],
    categories: showAxis
      ? categories.flatMap((label, index) =>
          index % every === 0
            ? [
                {
                  key: index,
                  x: round(chartPlaceX(index, count, plot)),
                  y: height - space[1],
                  label,
                },
              ]
            : [],
        )
      : [],
    areas:
      variant === "area"
        ? runs.map(({ key, color, run }) => ({ key, color, d: chartAreaPath(run, zero) }))
        : [],
    lines: runs.map(({ key, color, run }) => ({ key, color, d: linePath(run) })),
    bars: variant === "bar" ? chartBars(series, count, scale, plot) : [],
    slices: [],
    legend: series.map(({ id, label, colorIndex }, at) => ({
      key: id,
      color: chartColorIndex(colorIndex, at),
      label,
    })),
    table,
  };
}

export const CHART_PARTS = {
  root: "acme-chart",
  svg: "acme-chart__svg",
  grid: "acme-chart__grid",
  zero: "acme-chart__zero",
  tick: "acme-chart__tick",
  category: "acme-chart__category",
  line: "acme-chart__line",
  area: "acme-chart__area",
  bar: "acme-chart__bar",
  slice: "acme-chart__slice",
  table: "acme-chart__table",
  legend: "acme-chart__legend",
  legendItem: "acme-chart__legend-item",
  legendSwatch: "acme-chart__legend-swatch",
} as const;
