export type SparklineVariant = "line" | "bar";
export type SparklineTone = "accent" | "success" | "danger" | "neutral";

/** Sparkline's props in every framework. */
export type SparklineBaseProps = {
  /** Ordered numeric series to plot. */
  data: readonly number[];
  /** Accessible label describing the trend. */
  label: string;
  /** `"line"` draws a polyline; `"bar"` draws vertical bars. Defaults to `"line"`. */
  variant?: SparklineVariant;
  /** Semantic color tone. Defaults to `"accent"`. */
  tone?: SparklineTone;
  /** Width in CSS pixels. Defaults to `96`. */
  width?: number;
  /** Height in CSS pixels. Defaults to `28`. */
  height?: number;
};

export type SparklineBarRect = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

/** Computes SVG polyline `points` string for `data` inside `width` x `height` with 2px stroke padding. */
export function sparklinePoints(data: readonly number[], width = 96, height = 28): string {
  const finite = data.filter(Number.isFinite);
  if (finite.length === 0) return "";
  const pad = 2;
  const innerW = Math.max(1, width - pad * 2);
  const innerH = Math.max(1, height - pad * 2);
  if (finite.length === 1) {
    const midY = (pad + innerH / 2).toFixed(2);
    return `${pad.toFixed(2)},${midY} ${(width - pad).toFixed(2)},${midY}`;
  }
  const min = Math.min(...finite);
  const max = Math.max(...finite);
  const span = max - min;
  return finite
    .map((value, index) => {
      const x = pad + (index / (finite.length - 1)) * innerW;
      const ratio = span === 0 ? 0.5 : (value - min) / span;
      const y = pad + (1 - ratio) * innerH;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
}

/** Computes normalized bar rectangles for `variant="bar"` inside `width` x `height`. */
export function sparklineBars(
  data: readonly number[],
  width = 96,
  height = 28,
): SparklineBarRect[] {
  const finite = data.filter(Number.isFinite);
  if (finite.length === 0) return [];
  const min = Math.min(0, ...finite);
  const max = Math.max(...finite);
  const span = max - min;
  const gap = finite.length > 1 ? 2 : 0;
  const barWidth = Math.max(1, (width - gap * (finite.length - 1)) / finite.length);
  return finite.map((value, index) => {
    const ratio = span === 0 ? 0.5 : Math.max(0.08, (value - min) / span);
    const barHeight = Math.max(2, ratio * height);
    return {
      x: index * (barWidth + gap),
      y: height - barHeight,
      width: barWidth,
      height: barHeight,
    };
  });
}

export const SPARKLINE_PARTS = {
  root: "acme-sparkline",
  line: "acme-sparkline__line",
  bar: "acme-sparkline__bar",
} as const;
