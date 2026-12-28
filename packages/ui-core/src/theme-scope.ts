const MODE_ATTR = "data-theme";
const THEME_ATTR = "data-acme-theme";
const CONTRAST_ATTR = "data-contrast";
const DENSITY_ATTR = "data-density";
const MOTION_ATTR = "data-motion";
const DIRECTION_ATTR = "dir";

export type ThemeScope = {
  mode?: string;
  theme?: string;
  contrast?: string;
  density?: string;
  motion?: string;
  dir?: string;
};

/**
 * Finds the nearest subtree color mode, theme, contrast, density, motion and `dir` around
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
    dir: read(DIRECTION_ATTR),
  };
}

/**
 * Mirrors the nearest subtree `[data-theme]`, `[data-acme-theme]`, `[data-contrast]`,
 * `[data-density]`, `[data-motion]` and `[dir]` onto `target` (typically a portaled overlay wrapper in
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
      [DIRECTION_ATTR, scope.dir],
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
      attributeFilter: [
        MODE_ATTR,
        THEME_ATTR,
        CONTRAST_ATTR,
        DENSITY_ATTR,
        MOTION_ATTR,
        DIRECTION_ATTR,
      ],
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

const ROOT_CSS_ATTRS = [
  MODE_ATTR,
  THEME_ATTR,
  CONTRAST_ATTR,
  DENSITY_ATTR,
  MOTION_ATTR,
  "style",
  "class",
];

// What a theme's stylesheet, as the tokens' own, may give the root other values under.
const ROOT_CSS_MEDIA = [
  "(prefers-reduced-motion: reduce)",
  "(prefers-contrast: more)",
  "(prefers-color-scheme: dark)",
  "(pointer: coarse)",
];

const rootCssCache = new Map<string, string>();
let cachedRootFontSize: number | undefined;
let observedRoot: Element | undefined;
let rootCssObserver: MutationObserver | undefined;
let rootCssListeners: AbortController | undefined;

function forgetRootCss(): void {
  rootCssCache.clear();
  cachedRootFontSize = undefined;
}

/**
 * Clears the cached `:root` CSS custom property values read by `readCssPx` and `readCssMs`. They
 * are read again by themselves after a change to the root's attributes, to the stylesheets of the
 * page or to a preference of the person's; call this after a change that shows in none of these,
 * such as a rule a script adds to a stylesheet already there, or to `adoptedStyleSheets`.
 */
export function clearCssPropertyCache(): void {
  forgetRootCss();
  rootCssObserver?.disconnect();
  rootCssObserver = undefined;
  rootCssListeners?.abort();
  rootCssListeners = undefined;
  observedRoot = undefined;
}

function onLoad(event: Event): void {
  const { localName } = event.target as Element;
  // Not an image or a frame, of which a page loads many.
  if (localName === "link" || localName === "style") forgetRootCss();
}

function ensureRootCssObserver(root: Element): void {
  if (observedRoot === root) {
    // A change made just before, in the same task, which the observer has not been told of yet.
    if (rootCssObserver?.takeRecords().length) forgetRootCss();
    return;
  }
  clearCssPropertyCache();
  observedRoot = root;
  rootCssListeners = new AbortController();
  const { signal } = rootCssListeners;
  // A <link> or a <style> loads after it is added, and its event does not bubble.
  document.addEventListener("load", onLoad, { capture: true, signal });
  for (const query of ROOT_CSS_MEDIA) {
    // An app's tests may stand in for matchMedia with less than a browser has.
    globalThis.matchMedia?.(query)?.addEventListener?.("change", forgetRootCss, { signal });
  }
  if (typeof MutationObserver === "undefined") return;
  try {
    const observer = new MutationObserver(forgetRootCss);
    observer.observe(root, { attributes: true, attributeFilter: ROOT_CSS_ATTRS });
    // A stylesheet taken away, turned off or rewritten.
    observer.observe(document.head, {
      childList: true,
      characterData: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled", "media"],
    });
    rootCssObserver = observer;
  } catch {
    // Non-DOM mock roots in unit tests cannot be observed by a real MutationObserver.
  }
}

function readRootCssProperty(root: Element, property: string): string {
  ensureRootCssObserver(root);
  const cached = rootCssCache.get(property);
  if (cached !== undefined) return cached;
  const raw = getComputedStyle(root).getPropertyValue(property).trim();
  rootCssCache.set(property, raw);
  return raw;
}

function readRootFontSize(root: Element): number {
  ensureRootCssObserver(root);
  if (cachedRootFontSize !== undefined) return cachedRootFontSize;
  cachedRootFontSize = Number.parseFloat(getComputedStyle(root).fontSize) || 16;
  return cachedRootFontSize;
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
  const root = document.documentElement;
  const raw =
    !element || element === root
      ? readRootCssProperty(root, property)
      : getComputedStyle(element).getPropertyValue(property).trim();
  if (!raw) return fallback;
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value)) return fallback;
  if (raw.endsWith("rem")) {
    return value * readRootFontSize(root);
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
  const root = document.documentElement;
  const raw =
    !element || element === root
      ? readRootCssProperty(root, property)
      : getComputedStyle(element).getPropertyValue(property).trim();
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
