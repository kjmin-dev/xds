const MODE_ATTR = "data-theme";
const THEME_ATTR = "data-acme-theme";

export type ThemeScope = {
  mode?: string;
  theme?: string;
};

/**
 * Finds the nearest subtree color mode and theme attributes around `origin`, ignoring attributes
 * on `<html>` because those already inherit into `document.body`.
 */
export function readThemeScope(origin: Element | null | undefined): ThemeScope {
  if (!origin || typeof document === "undefined") return {};
  const root = document.documentElement;
  const modeHost = origin.closest(`[${MODE_ATTR}]`);
  const themeHost = origin.closest(`[${THEME_ATTR}]`);
  const mode =
    modeHost && modeHost !== root ? (modeHost.getAttribute(MODE_ATTR) ?? undefined) : undefined;
  const theme =
    themeHost && themeHost !== root ? (themeHost.getAttribute(THEME_ATTR) ?? undefined) : undefined;
  return { mode, theme };
}

/**
 * Mirrors the nearest subtree `[data-theme]` and `[data-acme-theme]` onto `target` (typically a
 * portaled overlay wrapper in `document.body`) and keeps them synchronized when ancestors change.
 */
export function syncThemeScope(
  origin: Element | null | undefined,
  target: HTMLElement | null | undefined,
): () => void {
  if (!origin || !target || typeof document === "undefined") return () => {};
  const apply = () => {
    const { mode, theme } = readThemeScope(origin);
    if (mode !== undefined) target.setAttribute(MODE_ATTR, mode);
    else target.removeAttribute(MODE_ATTR);
    if (theme !== undefined) target.setAttribute(THEME_ATTR, theme);
    else target.removeAttribute(THEME_ATTR);
  };
  apply();
  if (typeof MutationObserver === "undefined") return () => {};
  const observer = new MutationObserver(apply);
  let node: Element | null = origin;
  while (node && node !== document.documentElement) {
    observer.observe(node, { attributes: true, attributeFilter: [MODE_ATTR, THEME_ATTR] });
    node = node.parentElement;
  }
  return () => observer.disconnect();
}

/**
 * Reads a length custom property (in px) from `element` (or `:root`), falling back to `fallback`
 * outside a browser or when the property is unset. Allows Layer 3 themes to override JS-positioned
 * overlay offsets (Menu, Select, DatePicker, Tooltip).
 */
export function readCssPx(
  element: Element | null | undefined,
  property: string,
  fallback: number,
): number {
  if (typeof getComputedStyle === "undefined" || typeof document === "undefined") return fallback;
  const raw = getComputedStyle(element ?? document.documentElement)
    .getPropertyValue(property)
    .trim();
  if (!raw) return fallback;
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value)) return fallback;
  if (raw.endsWith("rem")) {
    const rootFont = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    return value * rootFont;
  }
  return value;
}

/**
 * Reads a duration custom property (in ms) from `element` (or `:root`), falling back to `fallback`.
 * Allows Layer 3 themes to override motion durations read by JS timers (Toast, Tooltip).
 */
export function readCssMs(
  element: Element | null | undefined,
  property: string,
  fallback: number,
): number {
  if (typeof getComputedStyle === "undefined" || typeof document === "undefined") return fallback;
  const raw = getComputedStyle(element ?? document.documentElement)
    .getPropertyValue(property)
    .trim();
  if (!raw) return fallback;
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value)) return fallback;
  return raw.endsWith("s") && !raw.endsWith("ms") ? value * 1000 : value;
}

/**
 * Extracts Zag's `--layer-index` custom property from a positioner's `style` (object or string)
 * so an overlay's sibling underlay stacks directly beneath its own positioner even inside nested
 * dialogs.
 */
export function underlayLayerStyle(style: unknown): Record<string, string> | undefined {
  if (typeof style === "string") {
    const match = /(?:^|;)\s*--layer-index\s*:\s*([^;]+)/.exec(style);
    const value = match?.[1]?.trim();
    return value ? { "--layer-index": value } : undefined;
  }
  if (style && typeof style === "object" && "--layer-index" in style) {
    const value = (style as Record<string, unknown>)["--layer-index"];
    if (typeof value === "number" || (typeof value === "string" && value !== "")) {
      return { "--layer-index": String(value) };
    }
  }
  return undefined;
}
