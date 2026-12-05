/** Hue in degrees and saturation and brightness in the unit interval. */
export type Hsv = { h: number; s: number; v: number };
export const blackHex = "#000000";

export function normalizeHex(input: string | undefined): string | undefined {
  const digits = input?.trim().replace(/^#/, "");
  if (!digits || !/^(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(digits)) return undefined;
  return `#${(digits.length === 3 ? digits.replace(/./g, "$&$&") : digits).toUpperCase()}`;
}
export const colorFraction = (value: number) =>
  Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
export function hsvHex({ h, s, v }: Hsv): string {
  const hue = Number.isFinite(h) ? ((h % 360) + 360) % 360 : 0;
  const sat = colorFraction(s),
    brightness = colorFraction(v);
  const channel = (n: number) => {
    const k = (n + hue / 60) % 6;
    return Math.round(255 * brightness * (1 - sat * Math.max(0, Math.min(k, 4 - k, 1))))
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(5)}${channel(3)}${channel(1)}`.toUpperCase();
}
export function hexHsv(input: string): Hsv {
  const hex = normalizeHex(input) ?? blackHex;
  const component = (at: number) => Number.parseInt(hex.slice(at, at + 2), 16) / 255;
  const r = component(1),
    g = component(3),
    b = component(5);
  const v = Math.max(r, g, b),
    delta = v - Math.min(r, g, b);
  const sector =
    delta === 0
      ? 0
      : v === r
        ? (g - b) / delta
        : v === g
          ? 2 + (b - r) / delta
          : 4 + (r - g) / delta;
  return { h: (sector * 60 + 360) % 360, s: v === 0 ? 0 : delta / v, v };
}
