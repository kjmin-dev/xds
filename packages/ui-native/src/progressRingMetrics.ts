/** Clamps a progress fraction to `[0, 1]`, treating non-finite numbers as `0`. */
export function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/** Whole percentage from `0` to `100` for a `0..1` progress fraction. */
export function progressRingPercent(value: number): number {
  return Math.round(clampProgress(value) * 100);
}

/** SVG geometry for a circular ring of `diameter` and `strokeWidth` at `value` (`0..1`). */
export function progressRingGeometry(
  diameter: number,
  strokeWidth: number,
  value: number,
): {
  clamped: number;
  percent: number;
  center: number;
  radius: number;
  circumference: number;
  dashOffset: number;
} {
  const clamped = clampProgress(value);
  const center = diameter / 2;
  const radius = Math.max(0, (diameter - strokeWidth) / 2);
  const circumference = 2 * Math.PI * radius;
  return {
    clamped,
    percent: Math.round(clamped * 100),
    center,
    radius,
    circumference,
    dashOffset: circumference * (1 - clamped),
  };
}
