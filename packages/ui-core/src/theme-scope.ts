const MODE_ATTR = "data-theme";
const THEME_ATTR = "data-acme-theme";
const CONTRAST_ATTR = "data-contrast";
const DENSITY_ATTR = "data-density";
const MOTION_ATTR = "data-motion";

export type ThemeScope = {
  mode?: string;
  theme?: string;
  contrast?: string;
  density?: string;
  motion?: string;
};

/**
 * Finds the nearest subtree color mode, theme, contrast, density and motion attributes around
 * `origin`, ignoring attributes on `<html>` because those already inherit into `document.body`.
 */
export function readThemeScope(origin: Element | null | undefined): ThemeScope {
  if (!origin || typeof document === "undefined") return {};
  const root = document.documentElement;
  const read = (name: string) => {
    const host = origin.closest(`[${name}]`);
    return host && host !== root ? (host.getAttribute(name) ?? undefined) : undefined;
  };
  return {
    mode: read(MODE_ATTR),
    theme: read(THEME_ATTR),
    contrast: read(CONTRAST_ATTR),
    density: read(DENSITY_ATTR),
    motion: read(MOTION_ATTR),
  };
}

/**
 * Mirrors the nearest subtree `[data-theme]`, `[data-acme-theme]`, `[data-contrast]`,
 * `[data-density]` and `[data-motion]` onto `target` (typically a portaled overlay wrapper in
 * `document.body`) and keeps them synchronized when ancestors change.
 */
export function syncThemeScope(
  origin: Element | null | undefined,
  target: HTMLElement | null | undefined,
): () => void {
  if (!origin || !target || typeof document === "undefined") return () => {};
  const apply = () => {
    const scope = readThemeScope(origin);
    for (const [name, value] of [
      [MODE_ATTR, scope.mode],
      [THEME_ATTR, scope.theme],
      [CONTRAST_ATTR, scope.contrast],
      [DENSITY_ATTR, scope.density],
      [MOTION_ATTR, scope.motion],
    ] as const) {
      if (value !== undefined) target.setAttribute(name, value);
      else target.removeAttribute(name);
    }
  };
  apply();
  if (typeof MutationObserver === "undefined") return () => {};
  const observer = new MutationObserver(apply);
  let node: Element | null = origin;
  while (node && node !== document.documentElement) {
    observer.observe(node, {
      attributes: true,
      attributeFilter: [MODE_ATTR, THEME_ATTR, CONTRAST_ATTR, DENSITY_ATTR, MOTION_ATTR],
    });
    node = node.parentElement;
  }
  return () => observer.disconnect();
}

/**
 * Whether reduced motion is active for `origin` (or the document): checks the nearest
 * `[data-motion]` attribute (`"reduced"` / `"standard"`) before falling back to
 * `prefers-reduced-motion: reduce`.
 */
export function prefersReducedMotion(origin?: Element | null): boolean {
  if (typeof document !== "undefined") {
    const host = (origin ?? document.documentElement).closest(`[${MOTION_ATTR}]`);
    const forced = host?.getAttribute(MOTION_ATTR);
    if (forced === "reduced") return true;
    if (forced === "standard") return false;
  }
  return globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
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
