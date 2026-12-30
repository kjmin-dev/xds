// Loads the DTCG token files and turns them into a small, validated model that the emitters share.
//
// Everything platform-specific happens in emit.ts, so a value that some platform cannot express
// is rejected here, once, for all of them. This file has no dependencies, so the generator runs
// with Node alone: `node tools/design-build/src/build.ts`.

import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import type { Icon } from "./icons.ts";
import type { CodeLanguage } from "./languages.ts";
import type { LocaleCatalog } from "./locales.ts";

export type Mode = "light" | "dark";
export const MODES: readonly Mode[] = ["light", "dark"];

/** sRGB, channels 0-255, straight alpha 0-1. */
export type Rgba = { r: number; g: number; b: number; a: number };

export type Shadow = {
  color: Rgba;
  offsetX: number;
  offsetY: number;
  blur: number;
  spread: number;
};

/** A text style. `lineHeight` is a multiple of the size, as in the token files. */
export type Typography = {
  families: string[];
  sizePx: number;
  weight: number;
  lineHeight: number;
  letterSpacingPx: number;
};

export type Value =
  | { kind: "dimension"; px: number }
  | { kind: "duration"; ms: number }
  | { kind: "number"; value: number }
  | { kind: "fontWeight"; value: number }
  | { kind: "fontFamily"; families: string[] }
  | { kind: "cubicBezier"; points: [number, number, number, number] }
  | { kind: "shadow"; shadow: Shadow }
  | { kind: "typography"; typography: Typography };

/** How the person points at the screen. Sizes differ between the two; nothing else does. */
export type InputMode = "pointer" | "touch";
export const INPUT_MODES: readonly InputMode[] = ["pointer", "touch"];

/** Layout density scale: standard comfortable spacing or tightened compact chrome. */
export type Density = "comfortable" | "compact";
export const DENSITIES: readonly Density[] = ["comfortable", "compact"];

/** Motion preference: standard animated transitions or reduced/instant transitions. */
export type MotionPreference = "standard" | "reduced";
export const MOTION_PREFERENCES: readonly MotionPreference[] = ["standard", "reduced"];

export type ColorToken = {
  path: string[];
  description?: string;
  deprecated?: true | string;
  light: Rgba;
  dark: Rgba;
  /**
   * Its colors at more contrast, when either differs: what the person's setting for more
   * contrast draws (`color.<mode>.contrast.json`, and every token that refers to one there).
   */
  more?: { light: Rgba; dark: Rgba };
};

/** The color of a token in a mode, at the contrast the person asked for. */
export function colorAt(token: ColorToken, mode: Mode, more: boolean): Rgba {
  return more && token.more ? token.more[mode] : token[mode];
}
export type ValueToken = {
  path: string[];
  description?: string;
  deprecated?: true | string;
  value: Value;
  /** Override value under reduced motion (`motion.reduced.json`), when it differs. */
  reduced?: Value;
};
/** A length that depends on the input mode, in pixels. */
export type SizeToken = {
  path: string[];
  description?: string;
  deprecated?: true | string;
  pointer: number;
  touch: number;
  /** Compact density overrides (`size.<input>.compact.json`), when either differs. */
  compact?: { pointer: number; touch: number };
};

export type Model = {
  /** Paths are relative to the top-level `color` group. */
  colors: ColorToken[];
  values: ValueToken[];
  /** Paths are relative to the top-level `size` group. */
  sizes: SizeToken[];
  /** From design/icons. Set by the build; a model loaded from tokens alone has none. */
  icons?: Icon[];
  /** From design/locales.json. Set by the build; a model loaded from tokens alone has none. */
  locales?: LocaleCatalog;
  /** From design/languages.json. Set by the build; a model loaded from tokens alone has none. */
  languages?: CodeLanguage[];
};

type RawToken = {
  path: string[];
  $type?: string;
  $value: unknown;
  $description?: string;
  $deprecated?: true | string;
};

export type TokenOverrides = Record<string, { $type: string; $value: unknown }>;
export type ThemeOverrides = Partial<Record<Mode | InputMode | "values", TokenOverrides>>;

export class TokenError extends Error {}

function fail(path: string[], message: string): never {
  throw new TokenError(`${path.join(".")}: ${message}`);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function toHex(channels: number[]): string {
  return `#${channels.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

export function parseColor(path: string[], value: unknown): Rgba {
  if (!isRecord(value)) fail(path, "a color must be a DTCG color object");
  // GPUI and React Native only take sRGB, so wide-gamut tokens would silently differ per platform.
  if (value.colorSpace !== "srgb") {
    fail(path, `color space "${String(value.colorSpace)}" is not supported, use "srgb"`);
  }
  const components = value.components;
  if (!Array.isArray(components) || components.length !== 3) {
    fail(path, "an sRGB color needs exactly three components");
  }
  const channels = components.map((component) => {
    if (!finite(component) || component < 0 || component > 1) {
      fail(path, "sRGB components must be numbers between 0 and 1");
    }
    return Math.round(component * 255);
  });
  const alpha = value.alpha === undefined ? 1 : value.alpha;
  if (!finite(alpha) || alpha < 0 || alpha > 1) {
    fail(path, "alpha must be a number between 0 and 1");
  }
  if (value.hex !== undefined) {
    if (typeof value.hex !== "string") fail(path, "hex must be a string");
    if (value.hex.toLowerCase() !== toHex(channels)) {
      fail(path, `hex ${value.hex} does not match the components, which give ${toHex(channels)}`);
    }
  }
  const [r, g, b] = channels as [number, number, number];
  return { r, g, b, a: alpha };
}

function parseUnit(path: string[], value: unknown, unit: string, what: string): number {
  if (!isRecord(value) || !finite(value.value) || value.unit !== unit) {
    fail(path, `${what} must be written as { "value": <number>, "unit": "${unit}" }`);
  }
  return value.value;
}

function parseValue(token: RawToken): Value {
  const { path, $value: value } = token;
  switch (token.$type) {
    case "dimension":
      return { kind: "dimension", px: parseUnit(path, value, "px", "a dimension") };
    case "duration":
      return { kind: "duration", ms: parseUnit(path, value, "ms", "a duration") };
    case "number":
    case "fontWeight":
      if (!finite(value)) fail(path, `a ${token.$type} must be a number`);
      return { kind: token.$type, value };
    case "fontFamily": {
      const families = typeof value === "string" ? [value] : value;
      if (!Array.isArray(families) || !families.every((family) => typeof family === "string")) {
        fail(path, "a fontFamily must be a string or a list of strings");
      }
      return { kind: "fontFamily", families };
    }
    case "cubicBezier":
      if (!Array.isArray(value) || value.length !== 4 || !value.every(finite)) {
        fail(path, "a cubicBezier must be four numbers");
      }
      return { kind: "cubicBezier", points: value as [number, number, number, number] };
    case "shadow": {
      if (!isRecord(value)) fail(path, "a shadow must be a single shadow object");
      // GPUI draws outer shadows only.
      if (value.inset === true) fail(path, "inset shadows are not supported on every platform");
      return {
        kind: "shadow",
        shadow: {
          color: parseColor(path, value.color),
          offsetX: parseUnit(path, value.offsetX, "px", "offsetX"),
          offsetY: parseUnit(path, value.offsetY, "px", "offsetY"),
          blur: parseUnit(path, value.blur, "px", "blur"),
          spread: parseUnit(path, value.spread, "px", "spread"),
        },
      };
    }
    case "typography": {
      if (!isRecord(value)) fail(path, "a typography token must be an object");
      const part = ($type: string, key: string) =>
        parseValue({ path: [...path, key], $type, $value: value[key] });
      const family = part("fontFamily", "fontFamily");
      const size = part("dimension", "fontSize");
      const weight = part("fontWeight", "fontWeight");
      const lineHeight = part("number", "lineHeight");
      const spacing = part("dimension", "letterSpacing");
      if (
        family.kind !== "fontFamily" ||
        size.kind !== "dimension" ||
        weight.kind !== "fontWeight" ||
        lineHeight.kind !== "number" ||
        spacing.kind !== "dimension"
      ) {
        return fail(path, "a typography token is malformed");
      }
      return {
        kind: "typography",
        typography: {
          families: family.families,
          sizePx: size.px,
          weight: weight.value,
          lineHeight: lineHeight.value,
          letterSpacingPx: spacing.px,
        },
      };
    }
    default:
      return fail(path, `token type "${String(token.$type)}" is not supported`);
  }
}

type Group = { [key: string]: unknown };

/** Later files add to earlier ones, and replace a token that both define. */
function merge(into: Group, from: Group): void {
  for (const [key, value] of Object.entries(from)) {
    const current = into[key];
    if (isRecord(value) && isRecord(current) && !("$value" in value) && !("$value" in current)) {
      merge(current, value);
    } else {
      into[key] = structuredClone(value);
    }
  }
}

/** A group's `$type` applies to every token below it that does not set its own. */
function flatten(group: Group, path: string[], type: string | undefined, out: RawToken[]): void {
  const inherited = typeof group.$type === "string" ? group.$type : type;
  if ("$value" in group) {
    let deprecated: true | string | undefined;
    if ("$deprecated" in group) {
      if (
        group.$deprecated === true ||
        (typeof group.$deprecated === "string" && group.$deprecated.trim().length > 0)
      ) {
        deprecated = group.$deprecated;
      } else {
        fail(path, "$deprecated must be true or a non-empty string");
      }
    }
    out.push({
      path,
      $value: group.$value,
      ...(inherited ? { $type: inherited } : {}),
      ...(typeof group.$description === "string" ? { $description: group.$description } : {}),
      ...(deprecated !== undefined ? { $deprecated: deprecated } : {}),
    });
    return;
  }
  for (const [key, value] of Object.entries(group)) {
    if (!key.startsWith("$") && isRecord(value)) flatten(value, [...path, key], inherited, out);
  }
}

const ALIAS = /^\{([^{}]+)\}$/;

/**
 * Reads DTCG files and returns their tokens with every alias replaced by the value it points to.
 * An alias is a whole value, such as "{palette.accent.600}", or a part of a composite value,
 * such as the `fontSize` of a typography token.
 */
async function loadFiles(
  tokensDir: string,
  files: string[],
  overrides: TokenOverrides = {},
): Promise<RawToken[]> {
  const root: Group = {};
  for (const file of files) {
    const path = resolve(tokensDir, file);
    if (!existsSync(path)) continue;
    let content: unknown;
    try {
      content = JSON.parse(await readFile(path, "utf8"));
    } catch (error) {
      throw new TokenError(`${file}: ${(error as Error).message}`);
    }
    if (!isRecord(content)) throw new TokenError(`${file}: a token file must hold a JSON object`);
    merge(root, content);
  }
  const tokens: RawToken[] = [];
  flatten(root, [], undefined, tokens);
  const byPath = new Map(tokens.map((token) => [token.path.join("."), token]));

  // Apply raw values before resolving aliases so component roles follow a changed foundation.
  for (const [path, value] of Object.entries(overrides)) {
    const token = byPath.get(path);
    if (!token) throw new TokenError(`unknown token "${path}"`);
    token.$type = value.$type;
    token.$value = value.$value;
  }

  const resolved = new Map<string, unknown>();
  const resolveToken = (token: RawToken, trail: string[]): unknown => {
    const key = token.path.join(".");
    if (resolved.has(key)) return resolved.get(key);
    if (trail.includes(key)) fail(token.path, `refers to itself through ${trail.join(" -> ")}`);
    const value = resolveValue(token, token.$value, [...trail, key]);
    resolved.set(key, value);
    return value;
  };
  const resolveValue = (owner: RawToken, value: unknown, trail: string[]): unknown => {
    if (typeof value === "string") {
      const target = ALIAS.exec(value)?.[1];
      if (target === undefined) return value;
      const token = byPath.get(target);
      if (!token) fail(owner.path, `refers to ${value}, which does not exist`);
      const resolvedValue = resolveToken(token, trail);
      if (value === owner.$value && token.$type) {
        if (owner.$type && owner.$type !== token.$type) {
          fail(owner.path, `a ${owner.$type} cannot refer to ${value} of type ${token.$type}`);
        }
        owner.$type = token.$type;
      }
      return resolvedValue;
    }
    if (Array.isArray(value)) return value.map((item) => resolveValue(owner, item, trail));
    if (isRecord(value)) {
      return Object.fromEntries(
        Object.entries(value).map(([key, part]) => [key, resolveValue(owner, part, trail)]),
      );
    }
    return value;
  };
  for (const token of tokens) token.$value = resolveToken(token, []);
  return tokens;
}

/** Pairs up a token set that exists once per mode, and insists that both modes define it. */
function pairUp<M extends string>(
  [first, second]: readonly [M, M],
  sets: readonly [RawToken[], RawToken[]],
  each: (token: RawToken, counterpart: RawToken) => void,
): void {
  const others = new Map(sets[1].map((token) => [token.path.join("."), token]));
  for (const token of sets[0]) {
    const key = token.path.join(".");
    const counterpart = others.get(key);
    if (!counterpart) fail(token.path, `is defined for ${first} mode but not for ${second} mode`);
    if (token.$type !== counterpart.$type) {
      fail(token.path, `must have the same type in ${first} and ${second} mode`);
    }
    if (token.$deprecated !== counterpart.$deprecated) {
      fail(token.path, `must have the same $deprecated value in ${first} and ${second} mode`);
    }
    others.delete(key);
    each(token, counterpart);
  }
  for (const token of others.values()) {
    fail(token.path, `is defined for ${second} mode but not for ${first} mode`);
  }
}

/**
 * `theme` is the path of a theme file to use in place of the palette's accent and neutral ramps,
 * for checking a theme without applying it.
 */
export async function loadModel(
  tokensDir: string,
  theme?: string,
  overrides: ThemeOverrides = {},
): Promise<Model> {
  // The palette is loaded so that the color files can refer to it, and then left out: only
  // colors with a meaning reach the platforms.
  const colorFiles = (mode: Mode, more = false) => [
    "palette.json",
    ...(theme ? [theme] : []),
    "base.json",
    `color.${mode}.json`,
    // More contrast changes some of the mode's tokens, and with them every token that refers to
    // one. A theme's own value for a token still wins: its file is checked at both contrasts.
    ...(more ? [`color.${mode}.contrast.json`] : []),
  ];
  const lightOverrides = { ...overrides.values, ...overrides.light };
  const darkOverrides = { ...overrides.values, ...overrides.dark };
  const hasCompactPointer = existsSync(resolve(tokensDir, "size.pointer.compact.json"));
  const hasCompactTouch = existsSync(resolve(tokensDir, "size.touch.compact.json"));
  const hasReducedMotion = existsSync(resolve(tokensDir, "motion.reduced.json"));
  const [
    light,
    dark,
    moreLight,
    moreDark,
    pointer,
    touch,
    compactPointer,
    compactTouch,
    reducedValues,
  ] = await Promise.all([
    loadFiles(tokensDir, colorFiles("light"), lightOverrides),
    loadFiles(tokensDir, colorFiles("dark"), darkOverrides),
    loadFiles(tokensDir, colorFiles("light", true), lightOverrides),
    loadFiles(tokensDir, colorFiles("dark", true), darkOverrides),
    loadFiles(tokensDir, ["size.pointer.json"], overrides.pointer),
    loadFiles(tokensDir, ["size.touch.json"], overrides.touch),
    hasCompactPointer
      ? loadFiles(tokensDir, ["size.pointer.json", "size.pointer.compact.json"])
      : Promise.resolve(undefined),
    hasCompactTouch
      ? loadFiles(tokensDir, ["size.touch.json", "size.touch.compact.json"])
      : Promise.resolve(undefined),
    hasReducedMotion ? loadFiles(tokensDir, ["motion.reduced.json"]) : Promise.resolve(undefined),
  ]);
  const reducedByPath = new Map<string, Value>();
  if (reducedValues) {
    const baseByPath = new Map(light.map((token) => [token.path.join("."), token]));
    for (const token of reducedValues) {
      if (token.path[0] !== "motion") {
        fail(token.path, 'motion.reduced.json may only change tokens under "motion"');
      }
      const key = token.path.join(".");
      const base = baseByPath.get(key);
      if (!base) {
        fail(token.path, "motion.reduced.json may only change a token of base.json");
      }
      const parsed = parseValue(token);
      if (!isDeepStrictEqual(parsed, parseValue(base))) {
        reducedByPath.set(key, parsed);
      }
    }
  }
  const moreOf = (mode: Mode, base: RawToken[], more: RawToken[]) => {
    const byPath = new Map(more.map((token) => [token.path.join("."), token]));
    const paths = new Set(base.map((token) => token.path.join(".")));
    for (const token of more) {
      if (!paths.has(token.path.join("."))) {
        fail(
          token.path,
          `color.${mode}.contrast.json may only change a token of color.${mode}.json`,
        );
      }
      if (
        token.$type !== "color" &&
        !isDeepStrictEqual(
          token.$value,
          base.find((other) => other.path.join(".") === token.path.join("."))?.$value,
        )
      ) {
        fail(token.path, "more contrast changes colors, and nothing else");
      }
    }
    return byPath;
  };
  const moreTokens = {
    light: moreOf("light", light, moreLight),
    dark: moreOf("dark", dark, moreDark),
  };

  const colors: ColorToken[] = [];
  const values: ValueToken[] = [];
  pairUp(["light", "dark"], [light, dark], (token, counterpart) => {
    const meta = {
      ...(token.$description ? { description: token.$description } : {}),
      ...(token.$deprecated !== undefined ? { deprecated: token.$deprecated } : {}),
    };
    if (token.path[0] === "palette") {
      // Checked even though it is not emitted: a bad ramp value would surface as a bad alias.
      parseColor(token.path, token.$value);
    } else if (token.$type === "color") {
      if (token.path[0] !== "color") fail(token.path, 'color tokens must live under "color"');
      const color: ColorToken = {
        path: token.path.slice(1),
        ...meta,
        light: parseColor(token.path, token.$value),
        dark: parseColor(token.path, counterpart.$value),
      };
      const key = token.path.join(".");
      const at = (mode: Mode) => parseColor(token.path, moreTokens[mode].get(key)?.$value);
      const more = { light: at("light"), dark: at("dark") };
      if (
        !isDeepStrictEqual(more.light, color.light) ||
        !isDeepStrictEqual(more.dark, color.dark)
      ) {
        color.more = more;
      }
      colors.push(color);
    } else {
      const value = parseValue(token);
      // A shared shadow can reference a color. Every client emits one value for it.
      if (!isDeepStrictEqual(value, parseValue(counterpart))) {
        fail(token.path, "a shared value must resolve identically in light and dark mode");
      }
      const key = token.path.join(".");
      const reduced = reducedByPath.get(key);
      values.push({ path: token.path, ...meta, value, ...(reduced ? { reduced } : {}) });
    }
  });

  const compactPointerByPath = new Map<string, number>();
  const compactTouchByPath = new Map<string, number>();
  const collectCompact = (
    input: InputMode,
    base: RawToken[],
    compact: RawToken[] | undefined,
    into: Map<string, number>,
  ) => {
    if (!compact) return;
    const basePaths = new Set(base.map((t) => t.path.join(".")));
    for (const token of compact) {
      const key = token.path.join(".");
      if (!basePaths.has(key)) {
        fail(
          token.path,
          `size.${input}.compact.json may only change a token of size.${input}.json`,
        );
      }
      if (token.path[0] !== "size" || token.$type !== "dimension") {
        fail(token.path, 'the compact size files hold dimensions under "size" and nothing else');
      }
      const px = parseUnit(token.path, token.$value, "px", "a compact size");
      if (px <= 0) fail(token.path, "compact size must be positive");
      into.set(key, px);
    }
  };
  collectCompact("pointer", pointer, compactPointer, compactPointerByPath);
  collectCompact("touch", touch, compactTouch, compactTouchByPath);

  const sizes: SizeToken[] = [];
  pairUp(["pointer", "touch"], [pointer, touch], (token, counterpart) => {
    if (token.path[0] !== "size" || token.$type !== "dimension") {
      fail(token.path, 'the size files hold dimensions under "size" and nothing else');
    }
    const key = token.path.join(".");
    const pointerPx = parseUnit(token.path, token.$value, "px", "a size");
    const touchPx = parseUnit(token.path, counterpart.$value, "px", "a size");
    const rawCompactPointer = compactPointerByPath.get(key);
    const rawCompactTouch = compactTouchByPath.get(key);
    const pointerOverridden =
      overrides.pointer !== undefined && Object.hasOwn(overrides.pointer, key);
    const touchOverridden = overrides.touch !== undefined && Object.hasOwn(overrides.touch, key);
    if (!pointerOverridden && rawCompactPointer !== undefined && rawCompactPointer > pointerPx) {
      fail(
        token.path,
        `compact pointer size (${rawCompactPointer}px) exceeds comfortable (${pointerPx}px)`,
      );
    }
    if (!touchOverridden && rawCompactTouch !== undefined && rawCompactTouch > touchPx) {
      fail(
        token.path,
        `compact touch size (${rawCompactTouch}px) exceeds comfortable (${touchPx}px)`,
      );
    }
    const compactPointerPx =
      rawCompactPointer !== undefined ? Math.min(rawCompactPointer, pointerPx) : pointerPx;
    const compactTouchPx =
      rawCompactTouch !== undefined ? Math.min(rawCompactTouch, touchPx) : touchPx;
    const compact =
      compactPointerPx !== pointerPx || compactTouchPx !== touchPx
        ? { pointer: compactPointerPx, touch: compactTouchPx }
        : undefined;
    sizes.push({
      path: token.path.slice(1),
      ...(token.$description ? { description: token.$description } : {}),
      ...(token.$deprecated !== undefined ? { deprecated: token.$deprecated } : {}),
      pointer: pointerPx,
      touch: touchPx,
      ...(compact ? { compact } : {}),
    });
  });
  const pointerTargetMin = sizes.find((s) => s.path.join(".") === "target-min")?.pointer;
  const pointerControlSm = sizes.find((s) => s.path.join(".") === "control.sm");
  if (
    pointerTargetMin !== undefined &&
    pointerControlSm?.compact &&
    pointerControlSm.compact.pointer < pointerTargetMin
  ) {
    fail(
      ["size", "control", "sm"],
      `compact pointer control.sm (${pointerControlSm.compact.pointer}px) must stay >= target-min (${pointerTargetMin}px)`,
    );
  }
  return { colors, values, sizes };
}
