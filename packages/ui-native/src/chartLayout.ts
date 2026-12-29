import { extent } from "./extent.ts";

/** What of a ChartSeries its shape is drawn from. */
export type ChartData = { label: string; data: readonly number[]; colorIndex?: number };

/** How many colors a chart has before they come round again. */
const COLORS = 6;

/** The color of a series, from 0: the one it asks for, or that of its place among the others. */
export function chartColor(colorIndex: number | undefined, place: number): number {
  const wanted = colorIndex === undefined ? place : Math.round(colorIndex) - 1;
  return ((wanted % COLORS) + COLORS) % COLORS;
}

/** The values a chart spans, and those its lines and labels are at. */
export type ChartScale = { min: number; max: number; ticks: readonly number[] };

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
export function chartScale(series: readonly ChartData[], line = false): ChartScale {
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
export type ChartPlot = { left: number; top: number; width: number; height: number };

/** How many places a chart has along its width: one for each category, or for each value. */
export function chartCount(series: readonly ChartData[], categories = 0): number {
  return Math.max(categories, ...series.map(({ data }) => data.length));
}

export function valueY(value: number, { min, max }: ChartScale, plot: ChartPlot): number {
  return plot.top + (1 - (value - min) / (max - min)) * plot.height;
}

/**
 * The middle of a place, where its category's label, a line's point and a bar group's middle
 * are. Counted from the right in a right-to-left layout, as the text is read.
 */
export function placeX(index: number, count: number, plot: ChartPlot, rtl: boolean): number {
  const along = ((index + 0.5) / count) * plot.width;
  return rtl ? plot.left + plot.width - along : plot.left + along;
}

type Point = { x: number; y: number };

/** The points of a line, in runs: a value that is no number leaves a gap in it. */
export function linePoints(
  data: readonly number[],
  count: number,
  scale: ChartScale,
  plot: ChartPlot,
  rtl: boolean,
): Point[][] {
  const runs: Point[][] = [];
  let run: Point[] = [];
  data.forEach((value, index) => {
    if (!Number.isFinite(value)) {
      run = [];
      return;
    }
    if (run.length === 0) runs.push(run);
    run.push({ x: placeX(index, count, plot, rtl), y: valueY(value, scale, plot) });
  });
  return runs;
}

/** The outline of the area between a run of a line and zero. */
export function areaPoints(run: readonly Point[], zeroY: number): Point[] {
  const [first] = run;
  const last = run.at(-1);
  if (!first || !last) return [];
  return [{ x: first.x, y: zeroY }, ...run, { x: last.x, y: zeroY }];
}

export function svgPoints(points: readonly Point[]): string {
  return points.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
}

export type ChartBar = {
  series: number;
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

/**
 * The bars of a chart, a group for each place with its middle where the place's is. A bar goes
 * from zero to its value, up or down. A zero has none, nor has a value that is no number.
 */
export function chartBars(
  series: readonly ChartData[],
  count: number,
  scale: ChartScale,
  plot: ChartPlot,
  rtl: boolean,
): ChartBar[] {
  if (count === 0 || series.length === 0) return [];
  const place = plot.width / count;
  const gap = series.length > 1 ? Math.min(2, place * 0.05) : 0;
  const width = (place * 0.75 - gap * (series.length - 1)) / series.length;
  const group = width * series.length + gap * (series.length - 1);
  const zero = valueY(0, scale, plot);
  return series.flatMap(({ data }, at) =>
    data.flatMap((value, index) => {
      if (!Number.isFinite(value) || value === 0) return [];
      // The first series is the first to be read, at the right in a right-to-left layout.
      const along = (rtl ? series.length - 1 - at : at) * (width + gap);
      const y = valueY(value, scale, plot);
      return [
        {
          series: at,
          index,
          x: placeX(index, count, plot, rtl) - group / 2 + along,
          y: Math.min(y, zero),
          width,
          height: Math.abs(y - zero),
        },
      ];
    }),
  );
}

/** Of how many categories one is labelled, so that labels this wide do not run together. */
export function labelEvery(labelWidth: number, count: number, plotWidth: number): number {
  if (count === 0 || plotWidth <= 0) return 1;
  return Math.max(1, Math.ceil(labelWidth / (plotWidth / count)));
}

export type ChartSlice = { index: number; value: number; path: string };

/**
 * The slices of a pie of the first series, clockwise from the top, with a hole of radius `inner`
 * for a donut. A slice has a size, so zero, a negative value and one that is no number have none.
 */
export function chartSlices(
  data: readonly number[],
  center: Point,
  outer: number,
  inner: number,
): ChartSlice[] {
  const sized = data.map((value) => (Number.isFinite(value) && value > 0 ? value : 0));
  const total = sized.reduce((sum, value) => sum + value, 0);
  const at = (radius: number, angle: number) =>
    `${(center.x + radius * Math.cos(angle)).toFixed(1)} ${(center.y + radius * Math.sin(angle)).toFixed(1)}`;
  let start = -Math.PI / 2;
  return sized.flatMap((value, index) => {
    if (value === 0) return [];
    // An arc that ends where it starts is not drawn, so a single slice stops just short.
    const sweep = Math.min(Math.PI * 1.9999, (value / total) * Math.PI * 2);
    const end = start + sweep;
    const large = sweep > Math.PI ? 1 : 0;
    const path =
      inner > 0
        ? `M ${at(outer, start)} A ${outer} ${outer} 0 ${large} 1 ${at(outer, end)} ` +
          `L ${at(inner, end)} A ${inner} ${inner} 0 ${large} 0 ${at(inner, start)} Z`
        : `M ${at(0, 0)} L ${at(outer, start)} A ${outer} ${outer} 0 ${large} 1 ${at(outer, end)} Z`;
    start = end;
    return [{ index, value, path }];
  });
}

/** What a place is called: its category, or its number where it has none. */
export function placeName(categories: readonly string[] | undefined, index: number): string {
  return categories?.[index] ?? String(index + 1);
}

/** A chart in words: its name, then every value of each series with its category. */
export function chartDescription(
  label: string,
  series: readonly ChartData[],
  categories: readonly string[] | undefined,
  format: (value: number) => string,
): string {
  const told = series.map(({ label: name, data }) => {
    const values = data.flatMap((value, index) =>
      Number.isFinite(value) ? [`${placeName(categories, index)} ${format(value)}`] : [],
    );
    return `${name}: ${values.join(", ")}`;
  });
  return [label, ...told].join(". ");
}
