export type MeterTone = "auto" | "accent" | "success" | "warning" | "danger";
export type ResolvedMeterTone = Exclude<MeterTone, "auto">;

/** Meter's props in every framework. */
export type MeterBaseProps = {
  /** Current scalar value. */
  value: number;
  /** Accessible and visible label naming what is measured. */
  label: string;
  /** Lower bound of the range. Defaults to `0`. */
  min?: number;
  /** Upper bound of the range. Defaults to `100`. */
  max?: number;
  /** Lower threshold below which values are considered low. */
  low?: number;
  /** Upper threshold above which values are considered high. */
  high?: number;
  /** Optimal value inside `[min, max]` used when `tone` is `"auto"`. */
  optimum?: number;
  /** Formatted value readout shown beside the label with `tabular-nums`. */
  valueLabel?: string;
  /** Fill color tone. `"auto"` derives success/warning/danger from `low`/`high`/`optimum`. */
  tone?: MeterTone;
};

/** Clamps `value` to `[min, max]` and returns a normalized percentage in `0..100`. */
export function meterPercent(value: number, min = 0, max = 100): number {
  const span = max - min;
  if (!Number.isFinite(span) || span <= 0) return 0;
  const clamped = Math.min(max, Math.max(min, value));
  return ((clamped - min) / span) * 100;
}

/**
 * Resolves `"auto"` into a concrete semantic tone following HTML `<meter>` threshold rules:
 * when `low`/`high` are absent it falls back to `"accent"`; otherwise compares `value`'s region
 * against the region containing `optimum` (defaulting to the midpoint of `[min, max]`).
 */
export function resolveMeterTone(options: {
  value: number;
  min?: number | undefined;
  max?: number | undefined;
  low?: number | undefined;
  high?: number | undefined;
  optimum?: number | undefined;
  tone?: MeterTone | undefined;
}): ResolvedMeterTone {
  const { value, min = 0, max = 100, low, high, optimum, tone = "auto" } = options;
  if (tone !== "auto") return tone;
  if (low === undefined && high === undefined) return "accent";

  const clamped = Math.min(max, Math.max(min, value));
  const lo = low ?? min;
  const hi = high ?? max;
  const opt = optimum ?? (min + max) / 2;

  const region = (n: number): 0 | 1 | 2 => (n < lo ? 0 : n > hi ? 2 : 1);
  const distance = Math.abs(region(clamped) - region(opt));
  if (distance === 0) return "success";
  if (distance === 1) return "warning";
  return "danger";
}

export const METER_PARTS = {
  root: "acme-meter",
  header: "acme-meter__header",
  label: "acme-meter__label",
  value: "acme-meter__value",
  track: "acme-meter__track",
  fill: "acme-meter__fill",
} as const;
