export type ChartVariant = "line" | "area" | "bar" | "pie" | "donut";
export type ChartColorIndex = 1 | 2 | 3 | 4 | 5 | 6;

export type ChartSeries = {
  /** Stable identifier for the series. */
  id: string;
  /** Human-readable series name shown in the legend. */
  label: string;
  /** Ordered numeric values for this series. */
  data: readonly number[];
  /** Optional 1..6 semantic chart color slot; defaults to `(index % 6) + 1`. */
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
  /** X-axis category labels (or pie/donut slice labels). */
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

export type ChartDomain = {
  readonly min: number;
  readonly max: number;
  readonly ticks: readonly number[];
};

export type ChartBarRect = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly colorIndex: ChartColorIndex;
  readonly seriesIndex: number;
  readonly valueIndex: number;
  readonly value: number;
};

export type ChartPieSlice = {
  readonly label: string;
  readonly value: number;
  readonly percent: number;
  readonly colorIndex: ChartColorIndex;
  readonly path: string;
};

export const CHART_VIEW_WIDTH = 480;

/** Resolves a 1..6 semantic chart color slot for a series. */
export function chartColorIndex(series: ChartSeries, fallbackIndex: number): ChartColorIndex {
  const raw = series.colorIndex ?? fallbackIndex + 1;
  const wrapped = ((((Math.round(raw) - 1) % 6) + 6) % 6) + 1;
  return wrapped as ChartColorIndex;
}

/** Computes a clean numeric domain and 4 evenly-spaced Y-axis ticks. */
export function chartDomain(series: readonly ChartSeries[]): ChartDomain {
  const values: number[] = [];
  for (const s of series) {
    for (const v of s.data) {
      if (Number.isFinite(v)) values.push(v);
    }
  }
  if (values.length === 0) {
    return { min: 0, max: 100, ticks: [0, 33, 67, 100] };
  }
  const rawMin = Math.min(0, ...values);
  const rawMax = Math.max(...values);
  const max = rawMax === rawMin ? rawMin + 1 : rawMax;
  const step = (max - rawMin) / 3;
  const ticks = [0, 1, 2, 3].map((i) => Math.round((rawMin + step * i) * 100) / 100);
  return { min: rawMin, max, ticks };
}

/** Computes SVG polyline `points` string for one cartesian series. */
export function chartLinePoints(
  data: readonly number[],
  domain: ChartDomain,
  width: number,
  height: number,
  padLeft = 36,
  padRight = 12,
  padTop = 12,
  padBottom = 24,
): string {
  if (data.length === 0) return "";
  const innerW = Math.max(1, width - padLeft - padRight);
  const innerH = Math.max(1, height - padTop - padBottom);
  const span = domain.max - domain.min || 1;
  return data
    .map((v, i) => {
      const safe = Number.isFinite(v) ? v : domain.min;
      const x =
        data.length === 1 ? padLeft + innerW / 2 : padLeft + (i / (data.length - 1)) * innerW;
      const y = padTop + (1 - (safe - domain.min) / span) * innerH;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
}

/** Computes SVG polygon `points` string for an area fill under a cartesian series. */
export function chartAreaPoints(
  data: readonly number[],
  domain: ChartDomain,
  width: number,
  height: number,
  padLeft = 36,
  padRight = 12,
  padTop = 12,
  padBottom = 24,
): string {
  const line = chartLinePoints(data, domain, width, height, padLeft, padRight, padTop, padBottom);
  if (!line) return "";
  const innerW = Math.max(1, width - padLeft - padRight);
  const baseY = (height - padBottom).toFixed(2);
  const firstX = data.length === 1 ? (padLeft + innerW / 2).toFixed(2) : padLeft.toFixed(2);
  const lastX =
    data.length === 1 ? (padLeft + innerW / 2).toFixed(2) : (padLeft + innerW).toFixed(2);
  return `${firstX},${baseY} ${line} ${lastX},${baseY}`;
}

/** Computes grouped vertical bar rectangles for `variant="bar"`. */
export function chartBarRects(
  series: readonly ChartSeries[],
  domain: ChartDomain,
  width: number,
  height: number,
  padLeft = 36,
  padRight = 12,
  padTop = 12,
  padBottom = 24,
): ChartBarRect[] {
  const count = series.reduce((acc, s) => Math.max(acc, s.data.length), 0);
  if (count === 0 || series.length === 0) return [];
  const innerW = Math.max(1, width - padLeft - padRight);
  const innerH = Math.max(1, height - padTop - padBottom);
  const span = domain.max - domain.min || 1;
  const groupW = innerW / count;
  const groupPad = Math.min(12, groupW * 0.2);
  const barGap = series.length > 1 ? 3 : 0;
  const barW = Math.max(2, (groupW - groupPad - barGap * (series.length - 1)) / series.length);
  const baseY = padTop + innerH;
  const rects: ChartBarRect[] = [];
  for (let i = 0; i < count; i++) {
    const groupStart = padLeft + i * groupW + groupPad / 2;
    for (let sIdx = 0; sIdx < series.length; sIdx++) {
      const s = series[sIdx];
      if (!s) continue;
      const raw = s.data[i] ?? 0;
      const safe = Number.isFinite(raw) ? raw : 0;
      const ratio = Math.max(0, (safe - domain.min) / span);
      const h = Math.max(2, ratio * innerH);
      rects.push({
        x: Math.round((groupStart + sIdx * (barW + barGap)) * 100) / 100,
        y: Math.round((baseY - h) * 100) / 100,
        width: Math.round(barW * 100) / 100,
        height: Math.round(h * 100) / 100,
        colorIndex: chartColorIndex(s, sIdx),
        seriesIndex: sIdx,
        valueIndex: i,
        value: safe,
      });
    }
  }
  return rects;
}

/** Computes SVG arc paths for `variant="pie"` or `variant="donut"`. */
export function chartPieSlices(
  series: readonly ChartSeries[],
  categories: readonly string[] | undefined,
  cx: number,
  cy: number,
  outerR: number,
  innerR = 0,
): ChartPieSlice[] {
  const first = series[0];
  if (!first || first.data.length === 0) return [];
  const rawValues = first.data.map((v) => (Number.isFinite(v) && v > 0 ? v : 0));
  const total = rawValues.reduce((a, b) => a + b, 0);
  if (total <= 0) return [];

  const slices: ChartPieSlice[] = [];
  let startAngle = -Math.PI / 2;
  for (let i = 0; i < rawValues.length; i++) {
    const value = rawValues[i] ?? 0;
    const fraction = value / total;
    const sweep = Math.min(Math.PI * 1.9999, fraction * Math.PI * 2);
    const endAngle = startAngle + sweep;
    const largeArc = sweep > Math.PI ? 1 : 0;

    const x1 = cx + outerR * Math.cos(startAngle);
    const y1 = cy + outerR * Math.sin(startAngle);
    const x2 = cx + outerR * Math.cos(endAngle);
    const y2 = cy + outerR * Math.sin(endAngle);

    let path: string;
    if (innerR > 0) {
      const ix1 = cx + innerR * Math.cos(endAngle);
      const iy1 = cy + innerR * Math.sin(endAngle);
      const ix2 = cx + innerR * Math.cos(startAngle);
      const iy2 = cy + innerR * Math.sin(startAngle);
      path = [
        `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
        `A ${outerR.toFixed(2)} ${outerR.toFixed(2)} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
        `L ${ix1.toFixed(2)} ${iy1.toFixed(2)}`,
        `A ${innerR.toFixed(2)} ${innerR.toFixed(2)} 0 ${largeArc} 0 ${ix2.toFixed(2)} ${iy2.toFixed(2)}`,
        "Z",
      ].join(" ");
    } else {
      path = [
        `M ${cx.toFixed(2)} ${cy.toFixed(2)}`,
        `L ${x1.toFixed(2)} ${y1.toFixed(2)}`,
        `A ${outerR.toFixed(2)} ${outerR.toFixed(2)} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
        "Z",
      ].join(" ");
    }

    slices.push({
      label: categories?.[i] ?? `${first.label} ${i + 1}`,
      value,
      percent: Math.round(fraction * 1000) / 10,
      colorIndex: ((i % 6) + 1) as ChartColorIndex,
      path,
    });
    startAngle = endAngle;
  }
  return slices;
}

export const CHART_PARTS = {
  root: "acme-chart",
  svg: "acme-chart__svg",
  grid: "acme-chart__grid",
  axis: "acme-chart__axis",
  line: "acme-chart__line",
  area: "acme-chart__area",
  bar: "acme-chart__bar",
  slice: "acme-chart__slice",
  legend: "acme-chart__legend",
  legendItem: "acme-chart__legend-item",
  legendSwatch: "acme-chart__legend-swatch",
} as const;
