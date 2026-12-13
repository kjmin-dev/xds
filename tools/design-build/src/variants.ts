// Project-defined visual variant manifest parser, validator, inheritance resolver, and contrast
// checker. Keeps the built-in component and theme contracts untouched while validating project
// extensions against the exact same DTCG color parser and WCAG contrast engine.

import {
  BLACK,
  type ContrastPair,
  PART,
  SURFACES,
  TEXT,
  WHITE,
  checkContrastPairs,
} from "./contrast.ts";
import {
  type ColorToken,
  MODES,
  type Model,
  type Rgba,
  TokenError,
  colorAt,
  isRecord,
  parseColor,
} from "./model.ts";
import type { Contract } from "./theme-contract.ts";

export const VARIANT_SCHEMA_VERSION = 1;

export const BUILT_IN_BUTTON_VARIANTS = ["primary", "secondary", "ghost", "danger"] as const;
export type BuiltInButtonVariant = (typeof BUILT_IN_BUTTON_VARIANTS)[number];

export const BUILT_IN_BADGE_TONES = [
  "neutral",
  "accent",
  "success",
  "warning",
  "danger",
  "overlay",
] as const;
export type BuiltInBadgeTone = (typeof BUILT_IN_BADGE_TONES)[number];

export const BUILT_IN_BANNER_TONES = ["info", "success", "warning", "danger"] as const;
export type BuiltInBannerTone = (typeof BUILT_IN_BANNER_TONES)[number];

export const BUILT_IN_TEXT_VARIANTS = [
  "display",
  "title",
  "heading",
  "body",
  "body-strong",
  "label",
  "detail",
  "footnote",
] as const;
export type BuiltInTextVariant = (typeof BUILT_IN_TEXT_VARIANTS)[number];

export const BUILT_IN_CARD_VARIANTS = ["standard"] as const;
export type BuiltInCardVariant = (typeof BUILT_IN_CARD_VARIANTS)[number];

export const BUILT_IN_CHIP_VARIANTS = ["standard"] as const;
export type BuiltInChipVariant = (typeof BUILT_IN_CHIP_VARIANTS)[number];

export const BUILT_IN_TOOLTIP_VARIANTS = ["standard"] as const;
export type BuiltInTooltipVariant = (typeof BUILT_IN_TOOLTIP_VARIANTS)[number];

export const KNOWN_CLIENTS = [
  "web-react",
  "web-solid",
  "web-vue",
  "web-svelte",
  "desktop-gpui",
  "rust-nsh",
  "ts-nsh",
  "mobile-react-native",
  "kotlin-compose",
  "dart-flutter",
  "ios-swiftui",
] as const;
export type ClientId = (typeof KNOWN_CLIENTS)[number];

export const POINTER_CLIENTS = [
  "web-react",
  "web-solid",
  "web-vue",
  "web-svelte",
  "desktop-gpui",
  "rust-nsh",
  "ts-nsh",
] as const;
export type PointerClientId = (typeof POINTER_CLIENTS)[number];

export const BORDER_WIDTH_TOKENS = {
  "border.width.thin": "thin",
  "border.width.thick": "thick",
} as const;
export type BorderWidthRef = "none" | "thin" | "thick";

export const SHADOW_TOKENS = {
  "shadow.subtle": "subtle",
  "shadow.raised": "raised",
  "shadow.overlay": "overlay",
} as const;
export type ShadowRef = "none" | "subtle" | "raised" | "overlay";

export const RADIUS_TOKENS = {
  "size.button-radius": "inherit",
  "radius.sm": "sm",
  "radius.md": "md",
  "radius.lg": "lg",
  "radius.xl": "xl",
  "radius.full": "full",
} as const;
export type RadiusRef = "inherit" | "sm" | "md" | "lg" | "xl" | "full";

export const CARD_RADIUS_TOKENS = {
  "radius.sm": "sm",
  "radius.md": "md",
  "radius.lg": "lg",
  "radius.xl": "xl",
} as const;
export type CardRadiusRef = "inherit" | "sm" | "md" | "lg" | "xl";

export const SURFACE_RADIUS_TOKENS = {
  "radius.sm": "sm",
  "radius.md": "md",
  "radius.lg": "lg",
  "radius.xl": "xl",
  "radius.full": "full",
} as const;

export const FONT_FAMILY_TOKENS = {
  "font.family.sans": "sans",
  "font.family.mono": "mono",
} as const;
export type TextFontFamilyRef = "sans" | "mono";

export const FONT_SIZE_TOKENS = {
  "font.size.xs": "xs",
  "font.size.sm": "sm",
  "font.size.md": "md",
  "font.size.lg": "lg",
  "font.size.xl": "xl",
  "font.size.2xl": "2xl",
} as const;
export type TextFontSizeRef = "xs" | "sm" | "md" | "lg" | "xl" | "2xl";

export const FONT_WEIGHT_TOKENS = {
  "font.weight.regular": "regular",
  "font.weight.medium": "medium",
  "font.weight.semibold": "semibold",
  "font.weight.bold": "bold",
} as const;
export type TextFontWeightRef = "regular" | "medium" | "semibold" | "bold";

export const LINE_HEIGHT_TOKENS = {
  "font.line-height.tight": "tight",
  "font.line-height.snug": "snug",
  "font.line-height.normal": "normal",
} as const;
export type TextLineHeightRef = "tight" | "snug" | "normal";

export type TextColorRef = { kind: "inherit" } | ColorRef;

export type ColorRef =
  | { kind: "transparent" }
  | { kind: "none" }
  | {
      kind: "token";
      /** Color token path without leading `color.` (e.g. `"accent.subtle"`). */
      path: string;
    }
  | {
      kind: "custom";
      /** Manifest custom token path without leading `color.` (e.g. `"promo.background"`). */
      name: string;
      light: Rgba;
      dark: Rgba;
      lightMore: Rgba;
      darkMore: Rgba;
      hasMore: boolean;
    };

export type ResolvedButtonState = {
  background: ColorRef;
  foreground: ColorRef;
  borderColor: ColorRef;
  shadow: ShadowRef;
};

export type ResolvedButtonSelectedState = {
  background: ColorRef;
  backgroundHover: ColorRef;
  backgroundPressed: ColorRef;
  foreground: ColorRef;
  borderColor: ColorRef;
  shadow: ShadowRef;
  fillIcon: boolean;
};

export type ResolvedButtonDisabledState = {
  background: ColorRef;
  foreground: ColorRef;
  borderColor: ColorRef;
};

export type ResolvedButtonAppearance = {
  background: ColorRef;
  foreground: ColorRef;
  borderColor: ColorRef;
  borderWidth: BorderWidthRef;
  shadow: ShadowRef;
  radius: RadiusRef;
  states: {
    hover: ResolvedButtonState;
    pressed: ResolvedButtonState;
    selected: ResolvedButtonSelectedState | null;
    disabled: ResolvedButtonDisabledState;
  };
  /** True when rest has no border while selected has one, so toggles reserve border space. */
  reserveBorderWhenSelectable: boolean;
};

export type ResolvedCustomToken = {
  /** Path without leading `color.` (e.g. `"promo.background"`). */
  name: string;
  description?: string;
  /** Present when every mode/contrast resolves to the exact same built-in contract token. */
  aliasOf?: string;
  light: Rgba;
  dark: Rgba;
  lightMore: Rgba;
  darkMore: Rgba;
  hasMore: boolean;
};

export type ResolvedButtonVariant = {
  name: string;
  description?: string;
  /** Immediate parent named by `extends`. */
  extends: string;
  /** Built-in ancestor at the root of the inheritance chain. */
  base: BuiltInButtonVariant;
  /** Full inheritance chain from immediate parent to built-in base. */
  chain: string[];
  appliesTo: ["Button", "IconButton"];
  clients: ClientId[];
  appearance: ResolvedButtonAppearance;
  contrastSurfaces: string[];
  checkBorder: boolean;
  referencedTokens: string[];
};

export type ResolvedBadgeAppearance = {
  background: ColorRef;
  foreground: ColorRef;
  borderColor: ColorRef;
  borderWidth: BorderWidthRef;
};

export type ResolvedBadgeTone = {
  name: string;
  description?: string;
  extends: string;
  base: BuiltInBadgeTone;
  chain: string[];
  appliesTo: ["Badge"];
  clients: ClientId[];
  appearance: ResolvedBadgeAppearance;
  contrastSurfaces: string[];
  checkBorder: boolean;
  referencedTokens: string[];
};

export type ResolvedBannerAppearance = {
  background: ColorRef;
  foreground: ColorRef;
  accent: ColorRef;
  borderColor: ColorRef;
  borderWidth: BorderWidthRef;
};

export type ResolvedBannerTone = {
  name: string;
  description?: string;
  extends: string;
  base: BuiltInBannerTone;
  chain: string[];
  appliesTo: ["Banner"];
  clients: ClientId[];
  appearance: ResolvedBannerAppearance;
  contrastSurfaces: string[];
  checkBorder: boolean;
  referencedTokens: string[];
};

export type ResolvedTextAppearance = {
  fontFamily: TextFontFamilyRef;
  fontSize: TextFontSizeRef;
  fontWeight: TextFontWeightRef;
  lineHeight: TextLineHeightRef;
  letterSpacing: number;
  color: TextColorRef;
};

export type ResolvedTextVariant = {
  name: string;
  description?: string;
  extends: string;
  base: BuiltInTextVariant;
  chain: string[];
  appliesTo: ["Text"];
  clients: ClientId[];
  appearance: ResolvedTextAppearance;
  contrastSurfaces: string[];
  referencedTokens: string[];
};

export type ResolvedCardState = {
  background: ColorRef;
  borderColor: ColorRef;
  shadow: ShadowRef;
};

export type ResolvedCardAppearance = {
  background: ColorRef;
  borderColor: ColorRef;
  borderWidth: BorderWidthRef;
  shadow: ShadowRef;
  radius: CardRadiusRef;
  states: {
    hover: ResolvedCardState;
    pressed: ResolvedCardState;
    selected: ResolvedCardState;
  };
};

export type ResolvedCardVariant = {
  name: string;
  description?: string;
  extends: string;
  base: BuiltInCardVariant;
  chain: string[];
  appliesTo: ["Card"];
  clients: ClientId[];
  appearance: ResolvedCardAppearance;
  contrastSurfaces: string[];
  checkBorder: boolean;
  referencedTokens: string[];
};

export type ResolvedChipState = {
  background: ColorRef;
  foreground: ColorRef;
  borderColor: ColorRef;
};

export type ResolvedChipSelectedState = {
  background: ColorRef;
  backgroundHover: ColorRef;
  backgroundPressed: ColorRef;
  foreground: ColorRef;
  borderColor: ColorRef;
};

export type ResolvedChipDisabledState = {
  background: ColorRef;
  foreground: ColorRef;
  borderColor: ColorRef;
};

export type ResolvedChipAppearance = {
  background: ColorRef;
  foreground: ColorRef;
  borderColor: ColorRef;
  borderWidth: BorderWidthRef;
  radius: RadiusRef;
  states: {
    hover: ResolvedChipState;
    pressed: ResolvedChipState;
    selected: ResolvedChipSelectedState;
    disabled: ResolvedChipDisabledState;
  };
};

export type ResolvedChipVariant = {
  name: string;
  description?: string;
  extends: string;
  base: BuiltInChipVariant;
  chain: string[];
  appliesTo: ["Chip"];
  clients: ClientId[];
  appearance: ResolvedChipAppearance;
  contrastSurfaces: string[];
  checkBorder: boolean;
  referencedTokens: string[];
};

export type ResolvedTooltipAppearance = {
  background: ColorRef;
  foreground: ColorRef;
  borderColor: ColorRef;
  borderWidth: BorderWidthRef;
  shadow: ShadowRef;
  radius: RadiusRef;
};

export type ResolvedTooltipVariant = {
  name: string;
  description?: string;
  extends: string;
  base: BuiltInTooltipVariant;
  chain: string[];
  appliesTo: ["Tooltip"];
  clients: PointerClientId[];
  appearance: ResolvedTooltipAppearance;
  contrastSurfaces: string[];
  checkBorder: boolean;
  referencedTokens: string[];
};

export type ResolvedVariantManifest = {
  schemaVersion: 1;
  contractVersion: string;
  extensionId?: string;
  customTokens: ResolvedCustomToken[];
  buttonVariants: ResolvedButtonVariant[];
  badgeTones: ResolvedBadgeTone[];
  bannerTones: ResolvedBannerTone[];
  textVariants: ResolvedTextVariant[];
  cardVariants: ResolvedCardVariant[];
  chipVariants: ResolvedChipVariant[];
  tooltipVariants: ResolvedTooltipVariant[];
  warnings: string[];
};

export type VariantCheckResult = {
  version: string;
  schemaVersion: number;
  extensionId?: string;
  ok: boolean;
  variants: Array<
    | {
        component: "Button";
        appliesTo: ["Button", "IconButton"];
        name: string;
        description?: string;
        extends: string;
        base: BuiltInButtonVariant;
        chain: string[];
        clients: ClientId[];
        tokens: string[];
        contrastSurfaces: string[];
        hasSelectedState: boolean;
      }
    | {
        component: "Badge";
        appliesTo: ["Badge"];
        name: string;
        description?: string;
        extends: string;
        base: BuiltInBadgeTone;
        chain: string[];
        clients: ClientId[];
        tokens: string[];
        contrastSurfaces: string[];
        hasSelectedState: false;
      }
    | {
        component: "Banner";
        appliesTo: ["Banner"];
        name: string;
        description?: string;
        extends: string;
        base: BuiltInBannerTone;
        chain: string[];
        clients: ClientId[];
        tokens: string[];
        contrastSurfaces: string[];
        hasSelectedState: false;
      }
    | {
        component: "Text";
        appliesTo: ["Text"];
        name: string;
        description?: string;
        extends: string;
        base: BuiltInTextVariant;
        chain: string[];
        clients: ClientId[];
        tokens: string[];
        contrastSurfaces: string[];
        hasSelectedState: false;
      }
    | {
        component: "Card";
        appliesTo: ["Card"];
        name: string;
        description?: string;
        extends: string;
        base: BuiltInCardVariant;
        chain: string[];
        clients: ClientId[];
        tokens: string[];
        contrastSurfaces: string[];
        hasSelectedState: true;
      }
    | {
        component: "Chip";
        appliesTo: ["Chip"];
        name: string;
        description?: string;
        extends: string;
        base: BuiltInChipVariant;
        chain: string[];
        clients: ClientId[];
        tokens: string[];
        contrastSurfaces: string[];
        hasSelectedState: true;
      }
    | {
        component: "Tooltip";
        appliesTo: ["Tooltip"];
        name: string;
        description?: string;
        extends: string;
        base: BuiltInTooltipVariant;
        chain: string[];
        clients: PointerClientId[];
        tokens: string[];
        contrastSurfaces: string[];
        hasSelectedState: false;
      }
  >;
  customTokens: Array<{
    path: string;
    aliasOf?: string;
    hasMoreContrast: boolean;
  }>;
  failures: string[];
  warnings: string[];
};

const SLUG = /^[a-z][a-z0-9-]*$/;
const CUSTOM_COLOR_PATH = /^color\.[a-z0-9-]+(?:\.[a-z0-9-]+)*$/;
const ALIAS = /^\{([^{}]+)\}$/;

const RESERVED_COMMON_NAMES = new Set<string>([
  "default",
  "none",
  "custom",
  "built-in",
  "builtin",
  "inherit",
  "class",
  "type",
  "in",
  "is",
  "as",
  "self",
  "super",
  "match",
  "switch",
  "case",
  "var",
  "val",
  "let",
  "const",
  "fn",
  "fun",
  "func",
  "struct",
  "enum",
  "static",
  "public",
  "private",
  "internal",
  "return",
  "true",
  "false",
  "null",
  "nil",
]);

const RESERVED_VARIANT_NAMES = new Set<string>([
  ...BUILT_IN_BUTTON_VARIANTS,
  ...RESERVED_COMMON_NAMES,
]);

const RESERVED_BADGE_TONE_NAMES = new Set<string>([
  ...BUILT_IN_BADGE_TONES,
  ...RESERVED_COMMON_NAMES,
]);

const RESERVED_BANNER_TONE_NAMES = new Set<string>([
  ...BUILT_IN_BANNER_TONES,
  ...RESERVED_COMMON_NAMES,
]);

const RESERVED_TEXT_VARIANT_NAMES = new Set<string>([
  ...BUILT_IN_TEXT_VARIANTS,
  ...RESERVED_COMMON_NAMES,
]);

const RESERVED_CARD_VARIANT_NAMES = new Set<string>([
  ...BUILT_IN_CARD_VARIANTS,
  ...RESERVED_COMMON_NAMES,
]);

const RESERVED_CHIP_VARIANT_NAMES = new Set<string>([
  ...BUILT_IN_CHIP_VARIANTS,
  ...RESERVED_COMMON_NAMES,
]);

const RESERVED_TOOLTIP_VARIANT_NAMES = new Set<string>([
  ...BUILT_IN_TOOLTIP_VARIANTS,
  ...RESERVED_COMMON_NAMES,
]);

const FONT_SIZE_PX: Record<TextFontSizeRef, number> = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 22,
  "2xl": 28,
};

const FONT_WEIGHT_NUM: Record<TextFontWeightRef, number> = {
  regular: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
};

/** Exact built-in Text appearances matching design/tokens/base.json across all nine clients. */
export const BUILT_IN_TEXT_APPEARANCES: Record<BuiltInTextVariant, ResolvedTextAppearance> = {
  display: {
    fontFamily: "sans",
    fontSize: "2xl",
    fontWeight: "bold",
    lineHeight: "tight",
    letterSpacing: -0.3,
    color: { kind: "inherit" },
  },
  title: {
    fontFamily: "sans",
    fontSize: "xl",
    fontWeight: "bold",
    lineHeight: "tight",
    letterSpacing: -0.2,
    color: { kind: "inherit" },
  },
  heading: {
    fontFamily: "sans",
    fontSize: "lg",
    fontWeight: "semibold",
    lineHeight: "snug",
    letterSpacing: 0,
    color: { kind: "inherit" },
  },
  body: {
    fontFamily: "sans",
    fontSize: "md",
    fontWeight: "regular",
    lineHeight: "normal",
    letterSpacing: 0,
    color: { kind: "inherit" },
  },
  "body-strong": {
    fontFamily: "sans",
    fontSize: "md",
    fontWeight: "semibold",
    lineHeight: "normal",
    letterSpacing: 0,
    color: { kind: "inherit" },
  },
  label: {
    fontFamily: "sans",
    fontSize: "sm",
    fontWeight: "medium",
    lineHeight: "snug",
    letterSpacing: 0,
    color: { kind: "inherit" },
  },
  detail: {
    fontFamily: "sans",
    fontSize: "sm",
    fontWeight: "regular",
    lineHeight: "normal",
    letterSpacing: 0,
    color: { kind: "inherit" },
  },
  footnote: {
    fontFamily: "sans",
    fontSize: "xs",
    fontWeight: "medium",
    lineHeight: "snug",
    letterSpacing: 0,
    color: { kind: "inherit" },
  },
};

function parseFontTokenRef<T extends string>(
  raw: unknown,
  label: string,
  table: Record<string, T>,
  referenced: Set<string>,
): T {
  if (typeof raw !== "string") {
    fail(
      `${label} must be a token alias (${Object.keys(table)
        .map((k) => `{${k}}`)
        .join(", ")})`,
    );
  }
  const match = ALIAS.exec(raw);
  if (!match) {
    fail(
      `${label}: expected a token alias (${Object.keys(table)
        .map((k) => `{${k}}`)
        .join(", ")})`,
    );
  }
  const path = match[1];
  if (!path || !Object.hasOwn(table, path)) {
    fail(
      `${label}: unknown token "{${path ?? ""}}" (allowed: ${Object.keys(table)
        .map((k) => `{${k}}`)
        .join(", ")})`,
    );
  }
  const resolved = table[path];
  if (resolved === undefined) {
    fail(`${label}: unknown token "{${path}}"`);
  }
  referenced.add(path);
  return resolved;
}

function fail(message: string): never {
  throw new TokenError(message);
}

function asObject(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) fail(`${label} must be an object`);
  return value;
}

function checkAllowedKeys(obj: Record<string, unknown>, allowed: readonly string[], label: string) {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) {
      fail(`${label}: unknown key "${key}" (allowed: ${allowed.join(", ")})`);
    }
  }
}

function parseSemver(version: string): [major: number, minor: number, patch: number] {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.exec(version);
  if (!match) fail(`invalid semantic version "${version}"`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function checkContractCompatibility(manifestVersion: string, contractVersion: string) {
  const [mMaj, mMin, mPat] = parseSemver(manifestVersion);
  const [cMaj, cMin, cPat] = parseSemver(contractVersion);
  if (mMaj !== cMaj) {
    fail(
      `variants.contractVersion "${manifestVersion}" is incompatible with xds contract "${contractVersion}" (different major version)`,
    );
  }
  if (mMin > cMin || (mMin === cMin && mPat > cPat)) {
    fail(
      `variants.contractVersion "${manifestVersion}" requires a newer xds release than "${contractVersion}"`,
    );
  }
}

function tokenRef(path: string): ColorRef {
  return { kind: "token", path };
}

function rgbaEqual(a: Rgba, b: Rgba): boolean {
  return a.r === b.r && a.g === b.g && a.b === b.b && a.a === b.a;
}

/** Exact built-in Badge appearances matching all nine client implementations. */
export const BUILT_IN_BADGE_APPEARANCES: Record<BuiltInBadgeTone, ResolvedBadgeAppearance> = {
  neutral: {
    background: tokenRef("badge.neutral.background"),
    foreground: tokenRef("badge.neutral.text"),
    borderColor: { kind: "none" },
    borderWidth: "none",
  },
  accent: {
    background: tokenRef("badge.accent.background"),
    foreground: tokenRef("badge.accent.text"),
    borderColor: { kind: "none" },
    borderWidth: "none",
  },
  success: {
    background: tokenRef("badge.success.background"),
    foreground: tokenRef("badge.success.text"),
    borderColor: { kind: "none" },
    borderWidth: "none",
  },
  warning: {
    background: tokenRef("badge.warning.background"),
    foreground: tokenRef("badge.warning.text"),
    borderColor: { kind: "none" },
    borderWidth: "none",
  },
  danger: {
    background: tokenRef("badge.danger.background"),
    foreground: tokenRef("badge.danger.text"),
    borderColor: { kind: "none" },
    borderWidth: "none",
  },
  overlay: {
    background: tokenRef("badge.overlay.background"),
    foreground: tokenRef("badge.overlay.text"),
    borderColor: { kind: "none" },
    borderWidth: "none",
  },
};

/** Exact built-in Banner appearances matching all nine client implementations. */
export const BUILT_IN_BANNER_APPEARANCES: Record<BuiltInBannerTone, ResolvedBannerAppearance> = {
  info: {
    background: tokenRef("banner.info.background"),
    foreground: tokenRef("banner.text"),
    accent: tokenRef("banner.info.accent"),
    borderColor: { kind: "none" },
    borderWidth: "none",
  },
  success: {
    background: tokenRef("banner.success.background"),
    foreground: tokenRef("banner.text"),
    accent: tokenRef("banner.success.accent"),
    borderColor: { kind: "none" },
    borderWidth: "none",
  },
  warning: {
    background: tokenRef("banner.warning.background"),
    foreground: tokenRef("banner.text"),
    accent: tokenRef("banner.warning.accent"),
    borderColor: { kind: "none" },
    borderWidth: "none",
  },
  danger: {
    background: tokenRef("banner.danger.background"),
    foreground: tokenRef("banner.text"),
    accent: tokenRef("banner.danger.accent"),
    borderColor: { kind: "none" },
    borderWidth: "none",
  },
};

/** Exact built-in Card appearances matching all nine client implementations. */
export const BUILT_IN_CARD_APPEARANCES: Record<BuiltInCardVariant, ResolvedCardAppearance> = {
  standard: {
    background: tokenRef("background.surface"),
    borderColor: tokenRef("border.default"),
    borderWidth: "thin",
    shadow: "subtle",
    radius: "inherit",
    states: {
      hover: {
        background: tokenRef("card.background-hover"),
        borderColor: tokenRef("border.default"),
        shadow: "subtle",
      },
      pressed: {
        background: tokenRef("card.background-pressed"),
        borderColor: tokenRef("border.default"),
        shadow: "subtle",
      },
      selected: {
        background: tokenRef("background.surface"),
        borderColor: tokenRef("card.border-selected"),
        shadow: "subtle",
      },
    },
  },
};

/** Exact built-in Chip appearances matching all nine client implementations. */
export const BUILT_IN_CHIP_APPEARANCES: Record<BuiltInChipVariant, ResolvedChipAppearance> = {
  standard: {
    background: tokenRef("chip.background"),
    foreground: tokenRef("chip.text"),
    borderColor: { kind: "none" },
    borderWidth: "none",
    radius: "inherit",
    states: {
      hover: {
        background: tokenRef("chip.background-hover"),
        foreground: tokenRef("chip.text"),
        borderColor: { kind: "none" },
      },
      pressed: {
        background: tokenRef("chip.background-pressed"),
        foreground: tokenRef("chip.text"),
        borderColor: { kind: "none" },
      },
      selected: {
        background: tokenRef("chip.selected-background"),
        backgroundHover: tokenRef("chip.selected-background-hover"),
        backgroundPressed: tokenRef("chip.selected-background-pressed"),
        foreground: tokenRef("chip.selected-text"),
        borderColor: tokenRef("chip.selected-border"),
      },
      disabled: {
        background: tokenRef("chip.disabled-background"),
        foreground: tokenRef("chip.disabled-text"),
        borderColor: { kind: "none" },
      },
    },
  },
};

/** Exact built-in Tooltip appearances matching all five pointer client implementations. */
export const BUILT_IN_TOOLTIP_APPEARANCES: Record<
  BuiltInTooltipVariant,
  ResolvedTooltipAppearance
> = {
  standard: {
    background: tokenRef("tooltip.background"),
    foreground: tokenRef("tooltip.text"),
    borderColor: { kind: "none" },
    borderWidth: "none",
    shadow: "none",
    radius: "inherit",
  },
};

/** Exact built-in Button appearances matching all nine client implementations. */
export const BUILT_IN_BUTTON_APPEARANCES: Record<BuiltInButtonVariant, ResolvedButtonAppearance> = {
  primary: {
    background: tokenRef("button.primary.background"),
    foreground: tokenRef("button.primary.text"),
    borderColor: { kind: "none" },
    borderWidth: "none",
    shadow: "subtle",
    radius: "inherit",
    states: {
      hover: {
        background: tokenRef("button.primary.background-hover"),
        foreground: tokenRef("button.primary.text"),
        borderColor: { kind: "none" },
        shadow: "subtle",
      },
      pressed: {
        background: tokenRef("button.primary.background-pressed"),
        foreground: tokenRef("button.primary.text"),
        borderColor: { kind: "none" },
        shadow: "subtle",
      },
      selected: null,
      disabled: {
        background: tokenRef("button.disabled.background"),
        foreground: tokenRef("button.disabled.text"),
        borderColor: { kind: "none" },
      },
    },
    reserveBorderWhenSelectable: false,
  },
  secondary: {
    background: tokenRef("button.secondary.background"),
    foreground: tokenRef("button.secondary.text"),
    borderColor: tokenRef("button.secondary.border"),
    borderWidth: "thin",
    shadow: "subtle",
    radius: "inherit",
    states: {
      hover: {
        background: tokenRef("button.secondary.background-hover"),
        foreground: tokenRef("button.secondary.text"),
        borderColor: tokenRef("button.secondary.border"),
        shadow: "subtle",
      },
      pressed: {
        background: tokenRef("button.secondary.background-pressed"),
        foreground: tokenRef("button.secondary.text"),
        borderColor: tokenRef("button.secondary.border"),
        shadow: "subtle",
      },
      selected: {
        background: tokenRef("button.selected.background"),
        backgroundHover: tokenRef("button.selected.background-hover"),
        backgroundPressed: tokenRef("button.selected.background-pressed"),
        foreground: tokenRef("button.selected.text"),
        borderColor: tokenRef("button.selected.border"),
        shadow: "none",
        fillIcon: true,
      },
      disabled: {
        background: tokenRef("button.disabled.background"),
        foreground: tokenRef("button.disabled.text"),
        borderColor: { kind: "none" },
      },
    },
    reserveBorderWhenSelectable: false,
  },
  ghost: {
    background: { kind: "transparent" },
    foreground: tokenRef("button.ghost.text"),
    borderColor: { kind: "none" },
    borderWidth: "none",
    shadow: "none",
    radius: "inherit",
    states: {
      hover: {
        background: tokenRef("button.ghost.background-hover"),
        foreground: tokenRef("button.ghost.text"),
        borderColor: { kind: "none" },
        shadow: "none",
      },
      pressed: {
        background: tokenRef("button.ghost.background-pressed"),
        foreground: tokenRef("button.ghost.text"),
        borderColor: { kind: "none" },
        shadow: "none",
      },
      selected: {
        background: tokenRef("button.selected.background"),
        backgroundHover: tokenRef("button.selected.background-hover"),
        backgroundPressed: tokenRef("button.selected.background-pressed"),
        foreground: tokenRef("button.selected.text"),
        borderColor: tokenRef("button.selected.border"),
        shadow: "none",
        fillIcon: true,
      },
      disabled: {
        background: { kind: "transparent" },
        foreground: tokenRef("button.disabled.text"),
        borderColor: { kind: "none" },
      },
    },
    reserveBorderWhenSelectable: true,
  },
  danger: {
    background: tokenRef("button.danger.background"),
    foreground: tokenRef("button.danger.text"),
    borderColor: { kind: "none" },
    borderWidth: "none",
    shadow: "subtle",
    radius: "inherit",
    states: {
      hover: {
        background: tokenRef("button.danger.background-hover"),
        foreground: tokenRef("button.danger.text"),
        borderColor: { kind: "none" },
        shadow: "subtle",
      },
      pressed: {
        background: tokenRef("button.danger.background-pressed"),
        foreground: tokenRef("button.danger.text"),
        borderColor: { kind: "none" },
        shadow: "subtle",
      },
      selected: null,
      disabled: {
        background: tokenRef("button.disabled.background"),
        foreground: tokenRef("button.disabled.text"),
        borderColor: { kind: "none" },
      },
    },
    reserveBorderWhenSelectable: false,
  },
};

type RawCustomTokenEntry = {
  $value: unknown;
  $description?: string;
};

function parseCustomTokenSection(
  raw: unknown,
  label: string,
  contract: Contract,
): Map<string, RawCustomTokenEntry> {
  const section = asObject(raw, label);
  const result = new Map<string, RawCustomTokenEntry>();
  for (const [key, entry] of Object.entries(section)) {
    if (!CUSTOM_COLOR_PATH.test(key)) {
      fail(
        `${label}.${key}: custom token path must start with "color." and use lowercase kebab-case segments`,
      );
    }
    if (Object.hasOwn(contract.colors, key)) {
      fail(
        `${label}.${key}: collides with built-in contract token "${key}"; override built-in tokens in a theme file instead`,
      );
    }
    const obj = asObject(entry, `${label}.${key}`);
    checkAllowedKeys(obj, ["$type", "$value", "$description"], `${label}.${key}`);
    if (obj.$type !== undefined && obj.$type !== "color") {
      fail(`${label}.${key}: only "$type": "color" is supported for custom variant tokens`);
    }
    if (!Object.hasOwn(obj, "$value")) {
      fail(`${label}.${key}: missing "$value"`);
    }
    if (obj.$description !== undefined && typeof obj.$description !== "string") {
      fail(`${label}.${key}.$description must be a string`);
    }
    result.set(key, {
      $value: obj.$value,
      ...(typeof obj.$description === "string" ? { $description: obj.$description } : {}),
    });
  }
  return result;
}

function resolveCustomTokens(
  rawTokens: unknown,
  model: Model,
  contract: Contract,
  warnings: string[],
): {
  tokens: ResolvedCustomToken[];
  byFullPath: Map<string, ResolvedCustomToken>;
  modelColors: ColorToken[];
} {
  if (rawTokens === undefined) {
    return { tokens: [], byFullPath: new Map(), modelColors: [] };
  }
  const section = asObject(rawTokens, "tokens");
  checkAllowedKeys(section, ["light", "dark", "lightContrast", "darkContrast"], "tokens");

  const light =
    section.light !== undefined
      ? parseCustomTokenSection(section.light, "tokens.light", contract)
      : new Map();
  const dark =
    section.dark !== undefined
      ? parseCustomTokenSection(section.dark, "tokens.dark", contract)
      : new Map();
  const lightContrast =
    section.lightContrast !== undefined
      ? parseCustomTokenSection(section.lightContrast, "tokens.lightContrast", contract)
      : new Map();
  const darkContrast =
    section.darkContrast !== undefined
      ? parseCustomTokenSection(section.darkContrast, "tokens.darkContrast", contract)
      : new Map();

  for (const key of light.keys()) {
    if (!dark.has(key)) fail(`tokens.dark: missing custom token "${key}" declared in tokens.light`);
  }
  for (const key of dark.keys()) {
    if (!light.has(key))
      fail(`tokens.light: missing custom token "${key}" declared in tokens.dark`);
  }
  for (const key of lightContrast.keys()) {
    if (!light.has(key)) {
      fail(`tokens.lightContrast.${key}: must override a token declared in tokens.light`);
    }
  }
  for (const key of darkContrast.keys()) {
    if (!dark.has(key)) {
      fail(`tokens.darkContrast.${key}: must override a token declared in tokens.dark`);
    }
  }

  const builtInByFullPath = new Map(
    model.colors.map((token) => [`color.${token.path.join(".")}`, token]),
  );

  function resolveValue(
    key: string,
    mode: "light" | "dark",
    more: boolean,
    trail: string[] = [],
  ): { rgba: Rgba; contractTarget?: string } {
    if (trail.includes(key)) {
      fail(`tokens.${mode}.${key}: circular reference (${[...trail, key].join(" -> ")})`);
    }
    const modeMap = mode === "light" ? light : dark;
    const moreMap = mode === "light" ? lightContrast : darkContrast;
    const entry = (more && moreMap.get(key)) || modeMap.get(key);
    if (!entry) fail(`tokens.${mode}.${key}: missing token definition`);

    const val = entry.$value;
    if (typeof val === "string") {
      const match = ALIAS.exec(val);
      if (!match) {
        fail(
          `tokens.${mode}.${key}: color value must be a DTCG sRGB object or token alias "{color.*}", got "${val}"`,
        );
      }
      const target = match[1] as string;
      if (target.startsWith("palette.")) {
        fail(
          `tokens.${mode}.${key}: cannot reference private palette token "{${target}}"; reference a contract color token "{color.*}" or define an explicit sRGB color`,
        );
      }
      if (!target.startsWith("color.")) {
        fail(`tokens.${mode}.${key}: color alias "{${target}}" must reference a color token`);
      }
      const builtIn = builtInByFullPath.get(target);
      if (builtIn) {
        if (contract.deprecated && Object.hasOwn(contract.deprecated, target)) {
          const note = contract.deprecated[target];
          warnings.push(
            note
              ? `tokens.${mode}.${key} references deprecated token ${target}: ${note}`
              : `tokens.${mode}.${key} references deprecated token ${target}`,
          );
        }
        return {
          rgba: colorAt(builtIn, mode, more),
          contractTarget: target.slice("color.".length),
        };
      }
      if (modeMap.has(target)) {
        return resolveValue(target, mode, more, [...trail, key]);
      }
      fail(`tokens.${mode}.${key}: unknown color token reference "{${target}}"`);
    }
    return { rgba: parseColor(["tokens", mode, key], val) };
  }

  const tokens: ResolvedCustomToken[] = [];
  const byFullPath = new Map<string, ResolvedCustomToken>();
  const modelColors: ColorToken[] = [];

  for (const key of light.keys()) {
    const lStd = resolveValue(key, "light", false);
    const dStd = resolveValue(key, "dark", false);
    const lMore = resolveValue(key, "light", true);
    const dMore = resolveValue(key, "dark", true);

    const aliasOf =
      lStd.contractTarget &&
      lStd.contractTarget === dStd.contractTarget &&
      lStd.contractTarget === lMore.contractTarget &&
      lStd.contractTarget === dMore.contractTarget
        ? lStd.contractTarget
        : undefined;

    const hasMore = !rgbaEqual(lStd.rgba, lMore.rgba) || !rgbaEqual(dStd.rgba, dMore.rgba);
    const name = key.slice("color.".length);
    const description = light.get(key)?.$description ?? dark.get(key)?.$description;
    const resolved: ResolvedCustomToken = {
      name,
      ...(description ? { description } : {}),
      ...(aliasOf ? { aliasOf } : {}),
      light: lStd.rgba,
      dark: dStd.rgba,
      lightMore: lMore.rgba,
      darkMore: dMore.rgba,
      hasMore,
    };
    tokens.push(resolved);
    byFullPath.set(key, resolved);
    modelColors.push({
      path: name.split("."),
      ...(description ? { description } : {}),
      light: lStd.rgba,
      dark: dStd.rgba,
      ...(hasMore ? { more: { light: lMore.rgba, dark: dMore.rgba } } : {}),
    });
  }

  return { tokens, byFullPath, modelColors };
}

function parseColorRef(
  value: unknown,
  label: string,
  allow: { transparent?: boolean; none?: boolean },
  contract: Contract,
  customTokens: Map<string, ResolvedCustomToken>,
  referencedTokens: Set<string>,
  warnings: string[],
): ColorRef {
  if (typeof value !== "string") {
    fail(
      `${label}: must be a color token reference "{color.*}"${allow.transparent ? ' or "transparent"' : ""}${allow.none ? ' or "none"' : ""}`,
    );
  }
  if (allow.transparent && value === "transparent") return { kind: "transparent" };
  if (allow.none && value === "none") return { kind: "none" };
  const match = ALIAS.exec(value);
  if (!match) {
    fail(
      `${label}: raw value "${value}" is not allowed; reference a color token "{color.*}"${allow.transparent ? ' or "transparent"' : ""}${allow.none ? ' or "none"' : ""}`,
    );
  }
  const target = match[1] as string;
  if (target.startsWith("palette.")) {
    fail(
      `${label}: cannot reference private palette token "{${target}}"; use a contract token "{color.*}" or a manifest custom token`,
    );
  }
  if (!target.startsWith("color.")) {
    fail(`${label}: token "{${target}}" is not a color token`);
  }
  if (Object.hasOwn(contract.colors, target)) {
    referencedTokens.add(target);
    if (contract.deprecated && Object.hasOwn(contract.deprecated, target)) {
      const note = contract.deprecated[target];
      warnings.push(
        note
          ? `${label} references deprecated token ${target}: ${note}`
          : `${label} references deprecated token ${target}`,
      );
    }
    return { kind: "token", path: target.slice("color.".length) };
  }
  const custom = customTokens.get(target);
  if (custom) {
    referencedTokens.add(target);
    if (custom.aliasOf) {
      return { kind: "token", path: custom.aliasOf };
    }
    return {
      kind: "custom",
      name: custom.name,
      light: custom.light,
      dark: custom.dark,
      lightMore: custom.lightMore,
      darkMore: custom.darkMore,
      hasMore: custom.hasMore,
    };
  }
  fail(`${label}: unknown color token reference "{${target}}"`);
}

function parseBorderWidthRef(
  value: unknown,
  label: string,
  referencedTokens: Set<string>,
): BorderWidthRef {
  if (value === "none") return "none";
  if (typeof value === "string") {
    const match = ALIAS.exec(value);
    if (match) {
      const target = match[1] as string;
      if (Object.hasOwn(BORDER_WIDTH_TOKENS, target)) {
        referencedTokens.add(target);
        return BORDER_WIDTH_TOKENS[target as keyof typeof BORDER_WIDTH_TOKENS];
      }
    }
  }
  fail(
    `${label}: must be "none" or one of ${Object.keys(BORDER_WIDTH_TOKENS)
      .map((k) => `"{${k}}"`)
      .join(", ")}`,
  );
}

function parseShadowRef(value: unknown, label: string, referencedTokens: Set<string>): ShadowRef {
  if (value === "none") return "none";
  if (typeof value === "string") {
    const match = ALIAS.exec(value);
    if (match) {
      const target = match[1] as string;
      if (Object.hasOwn(SHADOW_TOKENS, target)) {
        referencedTokens.add(target);
        return SHADOW_TOKENS[target as keyof typeof SHADOW_TOKENS];
      }
    }
  }
  fail(
    `${label}: must be "none" or one of ${Object.keys(SHADOW_TOKENS)
      .map((k) => `"{${k}}"`)
      .join(", ")}`,
  );
}

function parseRadiusRef(value: unknown, label: string, referencedTokens: Set<string>): RadiusRef {
  if (value === "inherit") return "inherit";
  if (typeof value === "string") {
    const match = ALIAS.exec(value);
    if (match) {
      const target = match[1] as string;
      if (Object.hasOwn(RADIUS_TOKENS, target)) {
        referencedTokens.add(target);
        return RADIUS_TOKENS[target as keyof typeof RADIUS_TOKENS];
      }
    }
  }
  fail(
    `${label}: must be "inherit" or one of ${Object.keys(RADIUS_TOKENS)
      .map((k) => `"{${k}}"`)
      .join(", ")}`,
  );
}

function parseCardRadiusRef(
  value: unknown,
  label: string,
  referencedTokens: Set<string>,
): CardRadiusRef {
  if (value === "inherit") return "inherit";
  if (typeof value === "string") {
    const match = ALIAS.exec(value);
    if (match) {
      const target = match[1] as string;
      if (Object.hasOwn(CARD_RADIUS_TOKENS, target)) {
        referencedTokens.add(target);
        return CARD_RADIUS_TOKENS[target as keyof typeof CARD_RADIUS_TOKENS];
      }
    }
  }
  fail(
    `${label}: must be "inherit" or one of ${Object.keys(CARD_RADIUS_TOKENS)
      .map((k) => `"{${k}}"`)
      .join(", ")}`,
  );
}

function parseSurfaceRadiusRef(
  value: unknown,
  label: string,
  referencedTokens: Set<string>,
): RadiusRef {
  if (value === "inherit") return "inherit";
  if (typeof value === "string") {
    const match = ALIAS.exec(value);
    if (match) {
      const target = match[1] as string;
      if (Object.hasOwn(SURFACE_RADIUS_TOKENS, target)) {
        referencedTokens.add(target);
        return SURFACE_RADIUS_TOKENS[target as keyof typeof SURFACE_RADIUS_TOKENS];
      }
    }
  }
  fail(
    `${label}: must be "inherit" or one of ${Object.keys(SURFACE_RADIUS_TOKENS)
      .map((k) => `"{${k}}"`)
      .join(", ")}`,
  );
}

function parsePointerClients(value: unknown, label: string): PointerClientId[] {
  if (value === undefined) return [...POINTER_CLIENTS];
  if (!Array.isArray(value) || value.length === 0) {
    fail(`${label}: must be a non-empty array of pointer client IDs`);
  }
  const seen = new Set<PointerClientId>();
  const out: PointerClientId[] = [];
  for (const item of value) {
    if (typeof item !== "string" || !(POINTER_CLIENTS as readonly string[]).includes(item)) {
      fail(
        `${label}: Tooltip is a pointer-only component; client "${String(item)}" is not a pointer client (allowed: ${POINTER_CLIENTS.join(", ")})`,
      );
    }
    const id = item as PointerClientId;
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

function parseClients(value: unknown, label: string): ClientId[] {
  if (value === undefined) return [...KNOWN_CLIENTS];
  if (!Array.isArray(value) || value.length === 0) {
    fail(`${label}: must be a non-empty array of client IDs`);
  }
  const seen = new Set<ClientId>();
  const out: ClientId[] = [];
  for (const item of value) {
    if (typeof item !== "string" || !(KNOWN_CLIENTS as readonly string[]).includes(item)) {
      fail(`${label}: unknown client "${String(item)}" (known: ${KNOWN_CLIENTS.join(", ")})`);
    }
    const id = item as ClientId;
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

function parseContrastSurfaces(
  rawContrast: unknown,
  label: string,
  contract: Contract,
  customTokens: Map<string, ResolvedCustomToken>,
  referencedTokens: Set<string>,
): { surfaces: string[]; checkBorder: boolean } {
  if (rawContrast === undefined) {
    return { surfaces: [...SURFACES], checkBorder: false };
  }
  const contrast = asObject(rawContrast, label);
  checkAllowedKeys(contrast, ["surfaces", "checkBorder"], label);
  let surfaces = [...SURFACES];
  if (contrast.surfaces !== undefined) {
    if (!Array.isArray(contrast.surfaces) || contrast.surfaces.length === 0) {
      fail(`${label}.surfaces must be a non-empty array of color token references or "any"`);
    }
    surfaces = contrast.surfaces.map((entry, idx) => {
      if (entry === "any") return "any";
      if (typeof entry !== "string") {
        fail(`${label}.surfaces[${idx}] must be a color token reference "{color.*}" or "any"`);
      }
      const match = ALIAS.exec(entry);
      if (!match) {
        fail(
          `${label}.surfaces[${idx}]: expected token reference "{color.*}" or "any", got "${entry}"`,
        );
      }
      const target = match[1] as string;
      if (Object.hasOwn(contract.colors, target) || customTokens.has(target)) {
        referencedTokens.add(target);
        return target.slice("color.".length);
      }
      return fail(`${label}.surfaces[${idx}]: unknown color token "{${target}}"`);
    });
  }
  if (contrast.checkBorder !== undefined && typeof contrast.checkBorder !== "boolean") {
    fail(`${label}.checkBorder must be a boolean`);
  }
  return { surfaces, checkBorder: contrast.checkBorder === true };
}

function isBuiltIn(name: string): name is BuiltInButtonVariant {
  return (BUILT_IN_BUTTON_VARIANTS as readonly string[]).includes(name);
}

function colorRefPath(ref: ColorRef): string | null {
  if (ref.kind === "token") return ref.path;
  if (ref.kind === "custom") return ref.name;
  return null;
}

function collectAppearanceTokens(appearance: ResolvedButtonAppearance, out: Set<string>) {
  const addColor = (ref: ColorRef) => {
    const path = colorRefPath(ref);
    if (path) out.add(`color.${path}`);
  };
  addColor(appearance.background);
  addColor(appearance.foreground);
  addColor(appearance.borderColor);
  if (appearance.borderWidth !== "none") out.add(`border.width.${appearance.borderWidth}`);
  if (appearance.shadow !== "none") out.add(`shadow.${appearance.shadow}`);
  if (appearance.radius === "inherit") out.add("size.button-radius");
  else out.add(`radius.${appearance.radius}`);
  for (const st of [appearance.states.hover, appearance.states.pressed]) {
    addColor(st.background);
    addColor(st.foreground);
    addColor(st.borderColor);
    if (st.shadow !== "none") out.add(`shadow.${st.shadow}`);
  }
  if (appearance.states.selected) {
    const sel = appearance.states.selected;
    addColor(sel.background);
    addColor(sel.backgroundHover);
    addColor(sel.backgroundPressed);
    addColor(sel.foreground);
    addColor(sel.borderColor);
    if (sel.shadow !== "none") out.add(`shadow.${sel.shadow}`);
  }
  addColor(appearance.states.disabled.background);
  addColor(appearance.states.disabled.foreground);
  addColor(appearance.states.disabled.borderColor);
}

/**
 * Parses, validates, and resolves a variant manifest against the active token model and contract.
 */
export function resolveVariantManifest(
  input: unknown,
  model: Model,
  contract: Contract,
): { manifest: ResolvedVariantManifest; combinedModel: Model } {
  const root = asObject(input, "variants");
  checkAllowedKeys(
    root,
    [
      "$schema",
      "$description",
      "schemaVersion",
      "contractVersion",
      "extensionId",
      "tokens",
      "components",
    ],
    "variants",
  );

  if (root.schemaVersion !== VARIANT_SCHEMA_VERSION) {
    fail(
      `variants.schemaVersion must be ${VARIANT_SCHEMA_VERSION} (got ${JSON.stringify(root.schemaVersion)})`,
    );
  }
  if (typeof root.contractVersion !== "string" || !root.contractVersion) {
    fail("variants.contractVersion must be a semver string");
  }
  checkContractCompatibility(root.contractVersion, contract.version);

  let extensionId: string | undefined;
  if (root.extensionId !== undefined) {
    if (typeof root.extensionId !== "string" || !SLUG.test(root.extensionId)) {
      fail(
        "variants.extensionId must be lowercase letters, digits, and hyphens starting with a letter",
      );
    }
    extensionId = root.extensionId;
  }

  const warnings: string[] = [];
  const custom = resolveCustomTokens(root.tokens, model, contract, warnings);
  const combinedModel: Model = {
    ...model,
    colors: [...model.colors, ...custom.modelColors],
  };

  const components = asObject(root.components, "variants.components");
  for (const compName of Object.keys(components)) {
    if (
      compName !== "Button" &&
      compName !== "Badge" &&
      compName !== "Banner" &&
      compName !== "Text" &&
      compName !== "Card" &&
      compName !== "Chip" &&
      compName !== "Tooltip"
    ) {
      fail(
        `variants.components.${compName}: component "${compName}" does not support visual variant extensions in schemaVersion ${VARIANT_SCHEMA_VERSION}. Supported components: Button (applies to Button and IconButton), Badge, Banner, Text, Card, Chip, Tooltip.`,
      );
    }
  }

  const buttonGroup =
    components.Button !== undefined
      ? asObject(components.Button, "variants.components.Button")
      : {};
  checkAllowedKeys(buttonGroup, ["variants"], "variants.components.Button");
  const rawVariants =
    buttonGroup.variants !== undefined
      ? asObject(buttonGroup.variants, "variants.components.Button.variants")
      : {};

  // Pre-validate names so extends targets are known before DFS resolution.
  for (const name of Object.keys(rawVariants)) {
    if (!SLUG.test(name)) {
      fail(
        `variants.components.Button.variants.${name}: variant name must match /^[a-z][a-z0-9-]*$/`,
      );
    }
    if (RESERVED_VARIANT_NAMES.has(name)) {
      fail(
        `variants.components.Button.variants.${name}: collides with built-in or reserved name "${name}"`,
      );
    }
  }

  const resolvedMap = new Map<string, ResolvedButtonVariant>();

  function resolveOne(name: string, trail: string[]): ResolvedButtonVariant {
    const existing = resolvedMap.get(name);
    if (existing) return existing;
    if (trail.includes(name)) {
      fail(
        `variants.components.Button.variants.${name}: inheritance cycle detected (${[...trail, name].join(" -> ")})`,
      );
    }

    const label = `variants.components.Button.variants.${name}`;
    const entry = asObject(rawVariants[name], label);
    checkAllowedKeys(
      entry,
      ["description", "extends", "appliesTo", "clients", "appearance", "contrast"],
      label,
    );

    if (entry.description !== undefined && typeof entry.description !== "string") {
      fail(`${label}.description must be a string`);
    }
    if (typeof entry.extends !== "string" || !entry.extends) {
      fail(
        `${label}.extends must name a built-in Button variant (${BUILT_IN_BUTTON_VARIANTS.join(", ")}) or another variant in this manifest`,
      );
    }

    // Validate appliesTo if provided (Button and IconButton share the Button variant family).
    if (entry.appliesTo !== undefined) {
      if (
        !Array.isArray(entry.appliesTo) ||
        entry.appliesTo.length !== 2 ||
        !entry.appliesTo.includes("Button") ||
        !entry.appliesTo.includes("IconButton")
      ) {
        fail(
          `${label}.appliesTo must be ["Button", "IconButton"] (Button and IconButton share the Button variant family)`,
        );
      }
    }

    const clients = parseClients(entry.clients, `${label}.clients`);

    let parentAppearance: ResolvedButtonAppearance;
    let base: BuiltInButtonVariant;
    let chain: string[];
    if (isBuiltIn(entry.extends)) {
      parentAppearance = BUILT_IN_BUTTON_APPEARANCES[entry.extends];
      base = entry.extends;
      chain = [entry.extends];
    } else if (Object.hasOwn(rawVariants, entry.extends)) {
      const parent = resolveOne(entry.extends, [...trail, name]);
      parentAppearance = parent.appearance;
      base = parent.base;
      chain = [entry.extends, ...parent.chain];
    } else {
      fail(
        `${label}.extends: unknown base variant "${entry.extends}" (expected one of ${BUILT_IN_BUTTON_VARIANTS.join(", ")} or another declared variant)`,
      );
    }

    const referenced = new Set<string>();
    const rawAppearance =
      entry.appearance !== undefined ? asObject(entry.appearance, `${label}.appearance`) : {};
    checkAllowedKeys(
      rawAppearance,
      ["background", "foreground", "borderColor", "borderWidth", "shadow", "radius", "states"],
      `${label}.appearance`,
    );

    const bgOverridden = Object.hasOwn(rawAppearance, "background");
    const fgOverridden = Object.hasOwn(rawAppearance, "foreground");
    const borderColorOverridden = Object.hasOwn(rawAppearance, "borderColor");
    const shadowOverridden = Object.hasOwn(rawAppearance, "shadow");

    const background = bgOverridden
      ? parseColorRef(
          rawAppearance.background,
          `${label}.appearance.background`,
          { transparent: true },
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.background;

    const foreground = fgOverridden
      ? parseColorRef(
          rawAppearance.foreground,
          `${label}.appearance.foreground`,
          {},
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.foreground;

    const borderColor = borderColorOverridden
      ? parseColorRef(
          rawAppearance.borderColor,
          `${label}.appearance.borderColor`,
          { none: true },
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.borderColor;

    let borderWidth: BorderWidthRef;
    if (Object.hasOwn(rawAppearance, "borderWidth")) {
      borderWidth = parseBorderWidthRef(
        rawAppearance.borderWidth,
        `${label}.appearance.borderWidth`,
        referenced,
      );
      if (borderColor.kind === "none" && borderWidth !== "none") {
        fail(
          `${label}.appearance.borderWidth cannot be "${borderWidth}" when borderColor is "none"`,
        );
      }
    } else if (borderColor.kind === "none") {
      borderWidth = "none";
    } else {
      borderWidth = parentAppearance.borderWidth === "none" ? "thin" : parentAppearance.borderWidth;
    }

    const shadow = shadowOverridden
      ? parseShadowRef(rawAppearance.shadow, `${label}.appearance.shadow`, referenced)
      : parentAppearance.shadow;

    const radius = Object.hasOwn(rawAppearance, "radius")
      ? parseRadiusRef(rawAppearance.radius, `${label}.appearance.radius`, referenced)
      : parentAppearance.radius;

    const rawStates =
      rawAppearance.states !== undefined
        ? asObject(rawAppearance.states, `${label}.appearance.states`)
        : {};
    checkAllowedKeys(
      rawStates,
      ["hover", "pressed", "selected", "disabled"],
      `${label}.appearance.states`,
    );

    const resolveInteractive = (
      stateName: "hover" | "pressed",
      parentState: ResolvedButtonState,
    ): ResolvedButtonState => {
      const stateLabel = `${label}.appearance.states.${stateName}`;
      const rawState =
        rawStates[stateName] !== undefined ? asObject(rawStates[stateName], stateLabel) : {};
      checkAllowedKeys(rawState, ["background", "foreground", "borderColor", "shadow"], stateLabel);

      let stateBg: ColorRef;
      if (Object.hasOwn(rawState, "background")) {
        stateBg = parseColorRef(
          rawState.background,
          `${stateLabel}.background`,
          { transparent: true },
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        );
      } else if (bgOverridden) {
        // Never inherit a stale hover/pressed fill from a base whose rest fill was replaced.
        stateBg = background;
        warnings.push(
          `Button.${name}: rest background was overridden without states.${stateName}.background; falling back to rest background`,
        );
      } else {
        stateBg = parentState.background;
      }

      const stateFg = Object.hasOwn(rawState, "foreground")
        ? parseColorRef(
            rawState.foreground,
            `${stateLabel}.foreground`,
            {},
            contract,
            custom.byFullPath,
            referenced,
            warnings,
          )
        : fgOverridden
          ? foreground
          : parentState.foreground;

      const stateBorder = Object.hasOwn(rawState, "borderColor")
        ? parseColorRef(
            rawState.borderColor,
            `${stateLabel}.borderColor`,
            { none: true },
            contract,
            custom.byFullPath,
            referenced,
            warnings,
          )
        : borderColorOverridden
          ? borderColor
          : parentState.borderColor;

      const stateShadow = Object.hasOwn(rawState, "shadow")
        ? parseShadowRef(rawState.shadow, `${stateLabel}.shadow`, referenced)
        : shadowOverridden
          ? shadow
          : parentState.shadow;

      return {
        background: stateBg,
        foreground: stateFg,
        borderColor: stateBorder,
        shadow: stateShadow,
      };
    };

    const hover = resolveInteractive("hover", parentAppearance.states.hover);
    const pressed = resolveInteractive("pressed", parentAppearance.states.pressed);

    let selected: ResolvedButtonSelectedState | null;
    if (!Object.hasOwn(rawStates, "selected")) {
      selected = parentAppearance.states.selected;
    } else if (rawStates.selected === null) {
      selected = null;
    } else {
      const selLabel = `${label}.appearance.states.selected`;
      const rawSel = asObject(rawStates.selected, selLabel);
      checkAllowedKeys(
        rawSel,
        [
          "background",
          "backgroundHover",
          "backgroundPressed",
          "foreground",
          "borderColor",
          "shadow",
          "fillIcon",
        ],
        selLabel,
      );
      const baseSel = parentAppearance.states.selected;
      if (
        !baseSel &&
        (!Object.hasOwn(rawSel, "background") || !Object.hasOwn(rawSel, "foreground"))
      ) {
        fail(
          `${selLabel}: base variant "${entry.extends}" has no selected appearance; specify at least "background" and "foreground"`,
        );
      }
      const selBgOverridden = Object.hasOwn(rawSel, "background");
      const selBg = selBgOverridden
        ? parseColorRef(
            rawSel.background,
            `${selLabel}.background`,
            { transparent: true },
            contract,
            custom.byFullPath,
            referenced,
            warnings,
          )
        : (baseSel as ResolvedButtonSelectedState).background;
      const selBgHover = Object.hasOwn(rawSel, "backgroundHover")
        ? parseColorRef(
            rawSel.backgroundHover,
            `${selLabel}.backgroundHover`,
            { transparent: true },
            contract,
            custom.byFullPath,
            referenced,
            warnings,
          )
        : selBgOverridden
          ? selBg
          : (baseSel as ResolvedButtonSelectedState).backgroundHover;
      const selBgPressed = Object.hasOwn(rawSel, "backgroundPressed")
        ? parseColorRef(
            rawSel.backgroundPressed,
            `${selLabel}.backgroundPressed`,
            { transparent: true },
            contract,
            custom.byFullPath,
            referenced,
            warnings,
          )
        : selBgOverridden
          ? selBg
          : (baseSel as ResolvedButtonSelectedState).backgroundPressed;
      const selFg = Object.hasOwn(rawSel, "foreground")
        ? parseColorRef(
            rawSel.foreground,
            `${selLabel}.foreground`,
            {},
            contract,
            custom.byFullPath,
            referenced,
            warnings,
          )
        : (baseSel as ResolvedButtonSelectedState).foreground;
      const selBorder = Object.hasOwn(rawSel, "borderColor")
        ? parseColorRef(
            rawSel.borderColor,
            `${selLabel}.borderColor`,
            { none: true },
            contract,
            custom.byFullPath,
            referenced,
            warnings,
          )
        : baseSel
          ? baseSel.borderColor
          : { kind: "none" as const };
      const selShadow = Object.hasOwn(rawSel, "shadow")
        ? parseShadowRef(rawSel.shadow, `${selLabel}.shadow`, referenced)
        : baseSel
          ? baseSel.shadow
          : "none";
      if (rawSel.fillIcon !== undefined && typeof rawSel.fillIcon !== "boolean") {
        fail(`${selLabel}.fillIcon must be a boolean`);
      }
      const fillIcon =
        rawSel.fillIcon !== undefined ? rawSel.fillIcon : baseSel ? baseSel.fillIcon : true;
      selected = {
        background: selBg,
        backgroundHover: selBgHover,
        backgroundPressed: selBgPressed,
        foreground: selFg,
        borderColor: selBorder,
        shadow: selShadow,
        fillIcon,
      };
    }

    const disLabel = `${label}.appearance.states.disabled`;
    const rawDis = rawStates.disabled !== undefined ? asObject(rawStates.disabled, disLabel) : {};
    checkAllowedKeys(rawDis, ["background", "foreground", "borderColor"], disLabel);

    let disabledBg: ColorRef;
    if (Object.hasOwn(rawDis, "background")) {
      disabledBg = parseColorRef(
        rawDis.background,
        `${disLabel}.background`,
        { transparent: true },
        contract,
        custom.byFullPath,
        referenced,
        warnings,
      );
    } else if (bgOverridden) {
      disabledBg =
        background.kind === "transparent"
          ? { kind: "transparent" }
          : tokenRef("button.disabled.background");
    } else {
      disabledBg = parentAppearance.states.disabled.background;
    }
    const disabledFg = Object.hasOwn(rawDis, "foreground")
      ? parseColorRef(
          rawDis.foreground,
          `${disLabel}.foreground`,
          {},
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.states.disabled.foreground;
    const disabledBorder = Object.hasOwn(rawDis, "borderColor")
      ? parseColorRef(
          rawDis.borderColor,
          `${disLabel}.borderColor`,
          { none: true },
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.states.disabled.borderColor;

    const appearance: ResolvedButtonAppearance = {
      background,
      foreground,
      borderColor,
      borderWidth,
      shadow,
      radius,
      states: {
        hover,
        pressed,
        selected,
        disabled: {
          background: disabledBg,
          foreground: disabledFg,
          borderColor: disabledBorder,
        },
      },
      reserveBorderWhenSelectable:
        borderColor.kind === "none" && selected !== null && selected.borderColor.kind !== "none",
    };

    const { surfaces, checkBorder } = parseContrastSurfaces(
      entry.contrast,
      `${label}.contrast`,
      contract,
      custom.byFullPath,
      referenced,
    );

    collectAppearanceTokens(appearance, referenced);

    const resolved: ResolvedButtonVariant = {
      name,
      ...(typeof entry.description === "string" ? { description: entry.description } : {}),
      extends: entry.extends,
      base,
      chain,
      appliesTo: ["Button", "IconButton"],
      clients,
      appearance,
      contrastSurfaces: surfaces,
      checkBorder,
      referencedTokens: [...referenced].sort(),
    };
    resolvedMap.set(name, resolved);
    return resolved;
  }

  const buttonVariants = Object.keys(rawVariants).map((name) => resolveOne(name, []));

  // ---- Badge tones ----
  const badgeGroup =
    components.Badge !== undefined ? asObject(components.Badge, "variants.components.Badge") : {};
  checkAllowedKeys(badgeGroup, ["tones"], "variants.components.Badge");
  const rawBadgeTones =
    badgeGroup.tones !== undefined
      ? asObject(badgeGroup.tones, "variants.components.Badge.tones")
      : {};

  for (const name of Object.keys(rawBadgeTones)) {
    if (!SLUG.test(name)) {
      fail(`variants.components.Badge.tones.${name}: tone name must match /^[a-z][a-z0-9-]*$/`);
    }
    if (RESERVED_BADGE_TONE_NAMES.has(name)) {
      fail(
        `variants.components.Badge.tones.${name}: collides with built-in or reserved name "${name}"`,
      );
    }
  }

  const resolvedBadgeMap = new Map<string, ResolvedBadgeTone>();
  function resolveBadge(name: string, trail: string[]): ResolvedBadgeTone {
    const existing = resolvedBadgeMap.get(name);
    if (existing) return existing;
    if (trail.includes(name)) {
      fail(
        `variants.components.Badge.tones.${name}: inheritance cycle detected (${[...trail, name].join(" -> ")})`,
      );
    }

    const label = `variants.components.Badge.tones.${name}`;
    const entry = asObject(rawBadgeTones[name], label);
    checkAllowedKeys(entry, ["description", "extends", "clients", "appearance", "contrast"], label);
    if (entry.description !== undefined && typeof entry.description !== "string") {
      fail(`${label}.description must be a string`);
    }
    if (typeof entry.extends !== "string" || !entry.extends) {
      fail(
        `${label}.extends must name a built-in Badge tone (${BUILT_IN_BADGE_TONES.join(", ")}) or another Badge tone in this manifest`,
      );
    }

    let parentAppearance: ResolvedBadgeAppearance;
    let base: BuiltInBadgeTone;
    let chain: string[];
    if ((BUILT_IN_BADGE_TONES as readonly string[]).includes(entry.extends)) {
      base = entry.extends as BuiltInBadgeTone;
      parentAppearance = BUILT_IN_BADGE_APPEARANCES[base];
      chain = [base];
    } else if (Object.hasOwn(rawBadgeTones, entry.extends)) {
      const parent = resolveBadge(entry.extends, [...trail, name]);
      base = parent.base;
      parentAppearance = parent.appearance;
      chain = [entry.extends, ...parent.chain];
    } else {
      fail(
        `${label}.extends references unknown Badge tone "${entry.extends}" (expected one of ${BUILT_IN_BADGE_TONES.join(", ")} or a tone in this manifest)`,
      );
    }

    const clients = parseClients(entry.clients, `${label}.clients`);
    const rawApp =
      entry.appearance !== undefined ? asObject(entry.appearance, `${label}.appearance`) : {};
    checkAllowedKeys(
      rawApp,
      ["background", "foreground", "borderColor", "borderWidth"],
      `${label}.appearance`,
    );

    const referenced = new Set<string>();
    const background = Object.hasOwn(rawApp, "background")
      ? parseColorRef(
          rawApp.background,
          `${label}.appearance.background`,
          { transparent: true },
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.background;
    const foreground = Object.hasOwn(rawApp, "foreground")
      ? parseColorRef(
          rawApp.foreground,
          `${label}.appearance.foreground`,
          {},
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.foreground;
    const borderColor = Object.hasOwn(rawApp, "borderColor")
      ? parseColorRef(
          rawApp.borderColor,
          `${label}.appearance.borderColor`,
          { none: true },
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.borderColor;
    const borderWidth = Object.hasOwn(rawApp, "borderWidth")
      ? parseBorderWidthRef(rawApp.borderWidth, `${label}.appearance.borderWidth`, referenced)
      : borderColor.kind !== "none" && parentAppearance.borderWidth === "none"
        ? "thin"
        : borderColor.kind === "none"
          ? "none"
          : parentAppearance.borderWidth;

    const appearance: ResolvedBadgeAppearance = {
      background,
      foreground,
      borderColor,
      borderWidth,
    };
    const { surfaces, checkBorder } = parseContrastSurfaces(
      entry.contrast,
      `${label}.contrast`,
      contract,
      custom.byFullPath,
      referenced,
    );
    for (const ref of [background, foreground, borderColor]) {
      const path = colorRefPath(ref);
      if (path) referenced.add(`color.${path}`);
    }

    const resolved: ResolvedBadgeTone = {
      name,
      ...(typeof entry.description === "string" ? { description: entry.description } : {}),
      extends: entry.extends,
      base,
      chain,
      appliesTo: ["Badge"],
      clients,
      appearance,
      contrastSurfaces: surfaces,
      checkBorder,
      referencedTokens: [...referenced].sort(),
    };
    resolvedBadgeMap.set(name, resolved);
    return resolved;
  }
  const badgeTones = Object.keys(rawBadgeTones).map((name) => resolveBadge(name, []));

  // ---- Banner tones ----
  const bannerGroup =
    components.Banner !== undefined
      ? asObject(components.Banner, "variants.components.Banner")
      : {};
  checkAllowedKeys(bannerGroup, ["tones"], "variants.components.Banner");
  const rawBannerTones =
    bannerGroup.tones !== undefined
      ? asObject(bannerGroup.tones, "variants.components.Banner.tones")
      : {};

  for (const name of Object.keys(rawBannerTones)) {
    if (!SLUG.test(name)) {
      fail(`variants.components.Banner.tones.${name}: tone name must match /^[a-z][a-z0-9-]*$/`);
    }
    if (RESERVED_BANNER_TONE_NAMES.has(name)) {
      fail(
        `variants.components.Banner.tones.${name}: collides with built-in or reserved name "${name}"`,
      );
    }
  }

  const resolvedBannerMap = new Map<string, ResolvedBannerTone>();
  function resolveBanner(name: string, trail: string[]): ResolvedBannerTone {
    const existing = resolvedBannerMap.get(name);
    if (existing) return existing;
    if (trail.includes(name)) {
      fail(
        `variants.components.Banner.tones.${name}: inheritance cycle detected (${[...trail, name].join(" -> ")})`,
      );
    }

    const label = `variants.components.Banner.tones.${name}`;
    const entry = asObject(rawBannerTones[name], label);
    checkAllowedKeys(entry, ["description", "extends", "clients", "appearance", "contrast"], label);
    if (entry.description !== undefined && typeof entry.description !== "string") {
      fail(`${label}.description must be a string`);
    }
    if (typeof entry.extends !== "string" || !entry.extends) {
      fail(
        `${label}.extends must name a built-in Banner tone (${BUILT_IN_BANNER_TONES.join(", ")}) or another Banner tone in this manifest`,
      );
    }

    let parentAppearance: ResolvedBannerAppearance;
    let base: BuiltInBannerTone;
    let chain: string[];
    if ((BUILT_IN_BANNER_TONES as readonly string[]).includes(entry.extends)) {
      base = entry.extends as BuiltInBannerTone;
      parentAppearance = BUILT_IN_BANNER_APPEARANCES[base];
      chain = [base];
    } else if (Object.hasOwn(rawBannerTones, entry.extends)) {
      const parent = resolveBanner(entry.extends, [...trail, name]);
      base = parent.base;
      parentAppearance = parent.appearance;
      chain = [entry.extends, ...parent.chain];
    } else {
      fail(
        `${label}.extends references unknown Banner tone "${entry.extends}" (expected one of ${BUILT_IN_BANNER_TONES.join(", ")} or a tone in this manifest)`,
      );
    }

    const clients = parseClients(entry.clients, `${label}.clients`);
    const rawApp =
      entry.appearance !== undefined ? asObject(entry.appearance, `${label}.appearance`) : {};
    checkAllowedKeys(
      rawApp,
      ["background", "foreground", "accent", "borderColor", "borderWidth"],
      `${label}.appearance`,
    );

    const referenced = new Set<string>();
    const background = Object.hasOwn(rawApp, "background")
      ? parseColorRef(
          rawApp.background,
          `${label}.appearance.background`,
          { transparent: true },
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.background;
    const foreground = Object.hasOwn(rawApp, "foreground")
      ? parseColorRef(
          rawApp.foreground,
          `${label}.appearance.foreground`,
          {},
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.foreground;
    const accent = Object.hasOwn(rawApp, "accent")
      ? parseColorRef(
          rawApp.accent,
          `${label}.appearance.accent`,
          {},
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.accent;
    const borderColor = Object.hasOwn(rawApp, "borderColor")
      ? parseColorRef(
          rawApp.borderColor,
          `${label}.appearance.borderColor`,
          { none: true },
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.borderColor;
    const borderWidth = Object.hasOwn(rawApp, "borderWidth")
      ? parseBorderWidthRef(rawApp.borderWidth, `${label}.appearance.borderWidth`, referenced)
      : borderColor.kind !== "none" && parentAppearance.borderWidth === "none"
        ? "thin"
        : borderColor.kind === "none"
          ? "none"
          : parentAppearance.borderWidth;

    const appearance: ResolvedBannerAppearance = {
      background,
      foreground,
      accent,
      borderColor,
      borderWidth,
    };
    const { surfaces, checkBorder } = parseContrastSurfaces(
      entry.contrast,
      `${label}.contrast`,
      contract,
      custom.byFullPath,
      referenced,
    );
    for (const ref of [background, foreground, accent, borderColor]) {
      const path = colorRefPath(ref);
      if (path) referenced.add(`color.${path}`);
    }

    const resolved: ResolvedBannerTone = {
      name,
      ...(typeof entry.description === "string" ? { description: entry.description } : {}),
      extends: entry.extends,
      base,
      chain,
      appliesTo: ["Banner"],
      clients,
      appearance,
      contrastSurfaces: surfaces,
      checkBorder,
      referencedTokens: [...referenced].sort(),
    };
    resolvedBannerMap.set(name, resolved);
    return resolved;
  }
  const bannerTones = Object.keys(rawBannerTones).map((name) => resolveBanner(name, []));

  // ---- Text variants ----
  const textGroup =
    components.Text !== undefined ? asObject(components.Text, "variants.components.Text") : {};
  checkAllowedKeys(textGroup, ["variants"], "variants.components.Text");
  const rawTextVariants =
    textGroup.variants !== undefined
      ? asObject(textGroup.variants, "variants.components.Text.variants")
      : {};

  for (const name of Object.keys(rawTextVariants)) {
    if (!SLUG.test(name)) {
      fail(
        `variants.components.Text.variants.${name}: variant name must match /^[a-z][a-z0-9-]*$/`,
      );
    }
    if (RESERVED_TEXT_VARIANT_NAMES.has(name)) {
      fail(
        `variants.components.Text.variants.${name}: collides with built-in or reserved name "${name}"`,
      );
    }
  }

  const resolvedTextMap = new Map<string, ResolvedTextVariant>();
  function resolveText(name: string, trail: string[]): ResolvedTextVariant {
    const existing = resolvedTextMap.get(name);
    if (existing) return existing;
    if (trail.includes(name)) {
      fail(
        `variants.components.Text.variants.${name}: inheritance cycle detected (${[...trail, name].join(" -> ")})`,
      );
    }

    const label = `variants.components.Text.variants.${name}`;
    const entry = asObject(rawTextVariants[name], label);
    checkAllowedKeys(entry, ["description", "extends", "clients", "appearance", "contrast"], label);
    if (entry.description !== undefined && typeof entry.description !== "string") {
      fail(`${label}.description must be a string`);
    }
    if (typeof entry.extends !== "string" || !entry.extends) {
      fail(
        `${label}.extends must name a built-in Text variant (${BUILT_IN_TEXT_VARIANTS.join(", ")}) or another Text variant in this manifest`,
      );
    }

    let parentAppearance: ResolvedTextAppearance;
    let base: BuiltInTextVariant;
    let chain: string[];
    if ((BUILT_IN_TEXT_VARIANTS as readonly string[]).includes(entry.extends)) {
      base = entry.extends as BuiltInTextVariant;
      parentAppearance = BUILT_IN_TEXT_APPEARANCES[base];
      chain = [base];
    } else if (Object.hasOwn(rawTextVariants, entry.extends)) {
      const parent = resolveText(entry.extends, [...trail, name]);
      base = parent.base;
      parentAppearance = parent.appearance;
      chain = [entry.extends, ...parent.chain];
    } else {
      fail(
        `${label}.extends references unknown Text variant "${entry.extends}" (expected one of ${BUILT_IN_TEXT_VARIANTS.join(", ")} or a variant in this manifest)`,
      );
    }

    const clients = parseClients(entry.clients, `${label}.clients`);
    const rawApp =
      entry.appearance !== undefined ? asObject(entry.appearance, `${label}.appearance`) : {};
    checkAllowedKeys(
      rawApp,
      ["fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "color"],
      `${label}.appearance`,
    );

    const referenced = new Set<string>();
    const fontFamily = Object.hasOwn(rawApp, "fontFamily")
      ? parseFontTokenRef(
          rawApp.fontFamily,
          `${label}.appearance.fontFamily`,
          FONT_FAMILY_TOKENS,
          referenced,
        )
      : parentAppearance.fontFamily;
    const fontSize = Object.hasOwn(rawApp, "fontSize")
      ? parseFontTokenRef(
          rawApp.fontSize,
          `${label}.appearance.fontSize`,
          FONT_SIZE_TOKENS,
          referenced,
        )
      : parentAppearance.fontSize;
    const fontWeight = Object.hasOwn(rawApp, "fontWeight")
      ? parseFontTokenRef(
          rawApp.fontWeight,
          `${label}.appearance.fontWeight`,
          FONT_WEIGHT_TOKENS,
          referenced,
        )
      : parentAppearance.fontWeight;
    const lineHeight = Object.hasOwn(rawApp, "lineHeight")
      ? parseFontTokenRef(
          rawApp.lineHeight,
          `${label}.appearance.lineHeight`,
          LINE_HEIGHT_TOKENS,
          referenced,
        )
      : parentAppearance.lineHeight;

    let letterSpacing = parentAppearance.letterSpacing;
    if (Object.hasOwn(rawApp, "letterSpacing")) {
      if (
        typeof rawApp.letterSpacing !== "number" ||
        !Number.isFinite(rawApp.letterSpacing) ||
        rawApp.letterSpacing < -2 ||
        rawApp.letterSpacing > 4
      ) {
        fail(`${label}.appearance.letterSpacing must be a finite number between -2 and 4 (px)`);
      }
      letterSpacing = rawApp.letterSpacing;
    }

    let color: TextColorRef = parentAppearance.color;
    if (Object.hasOwn(rawApp, "color")) {
      if (rawApp.color === "inherit") {
        color = { kind: "inherit" };
      } else {
        color = parseColorRef(
          rawApp.color,
          `${label}.appearance.color`,
          {},
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        );
      }
    }

    const appearance: ResolvedTextAppearance = {
      fontFamily,
      fontSize,
      fontWeight,
      lineHeight,
      letterSpacing,
      color,
    };
    const { surfaces } = parseContrastSurfaces(
      entry.contrast,
      `${label}.contrast`,
      contract,
      custom.byFullPath,
      referenced,
    );
    if (color.kind !== "inherit") {
      const path = colorRefPath(color);
      if (path) referenced.add(`color.${path}`);
    }

    const resolved: ResolvedTextVariant = {
      name,
      ...(typeof entry.description === "string" ? { description: entry.description } : {}),
      extends: entry.extends,
      base,
      chain,
      appliesTo: ["Text"],
      clients,
      appearance,
      contrastSurfaces: surfaces,
      referencedTokens: [...referenced].sort(),
    };
    resolvedTextMap.set(name, resolved);
    return resolved;
  }
  const textVariants = Object.keys(rawTextVariants).map((name) => resolveText(name, []));

  // ---- Card variants ----
  const cardGroup =
    components.Card !== undefined ? asObject(components.Card, "variants.components.Card") : {};
  checkAllowedKeys(cardGroup, ["variants"], "variants.components.Card");
  const rawCardVariants =
    cardGroup.variants !== undefined
      ? asObject(cardGroup.variants, "variants.components.Card.variants")
      : {};

  for (const name of Object.keys(rawCardVariants)) {
    if (!SLUG.test(name)) {
      fail(
        `variants.components.Card.variants.${name}: variant name must match /^[a-z][a-z0-9-]*$/`,
      );
    }
    if (RESERVED_CARD_VARIANT_NAMES.has(name)) {
      fail(
        `variants.components.Card.variants.${name}: collides with built-in or reserved name "${name}"`,
      );
    }
  }

  const resolvedCardMap = new Map<string, ResolvedCardVariant>();
  function resolveCard(name: string, trail: string[]): ResolvedCardVariant {
    const existing = resolvedCardMap.get(name);
    if (existing) return existing;
    if (trail.includes(name)) {
      fail(
        `variants.components.Card.variants.${name}: inheritance cycle detected (${[...trail, name].join(" -> ")})`,
      );
    }

    const label = `variants.components.Card.variants.${name}`;
    const entry = asObject(rawCardVariants[name], label);
    checkAllowedKeys(entry, ["description", "extends", "clients", "appearance", "contrast"], label);
    if (entry.description !== undefined && typeof entry.description !== "string") {
      fail(`${label}.description must be a string`);
    }
    if (typeof entry.extends !== "string" || !entry.extends) {
      fail(
        `${label}.extends must name a built-in Card variant (${BUILT_IN_CARD_VARIANTS.join(", ")}) or another Card variant in this manifest`,
      );
    }

    let parentAppearance: ResolvedCardAppearance;
    let base: BuiltInCardVariant;
    let chain: string[];
    if ((BUILT_IN_CARD_VARIANTS as readonly string[]).includes(entry.extends)) {
      base = entry.extends as BuiltInCardVariant;
      parentAppearance = BUILT_IN_CARD_APPEARANCES[base];
      chain = [base];
    } else if (Object.hasOwn(rawCardVariants, entry.extends)) {
      const parent = resolveCard(entry.extends, [...trail, name]);
      base = parent.base;
      parentAppearance = parent.appearance;
      chain = [entry.extends, ...parent.chain];
    } else {
      fail(
        `${label}.extends references unknown Card variant "${entry.extends}" (expected one of ${BUILT_IN_CARD_VARIANTS.join(", ")} or a variant in this manifest)`,
      );
    }

    const clients = parseClients(entry.clients, `${label}.clients`);
    const rawApp =
      entry.appearance !== undefined ? asObject(entry.appearance, `${label}.appearance`) : {};
    checkAllowedKeys(
      rawApp,
      ["background", "borderColor", "borderWidth", "shadow", "radius", "states"],
      `${label}.appearance`,
    );

    const referenced = new Set<string>();
    const bgOverridden = Object.hasOwn(rawApp, "background");
    const borderColorOverridden = Object.hasOwn(rawApp, "borderColor");
    const shadowOverridden = Object.hasOwn(rawApp, "shadow");

    const background = bgOverridden
      ? parseColorRef(
          rawApp.background,
          `${label}.appearance.background`,
          { transparent: true },
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.background;
    const borderColor = borderColorOverridden
      ? parseColorRef(
          rawApp.borderColor,
          `${label}.appearance.borderColor`,
          { none: true },
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.borderColor;
    let borderWidth: BorderWidthRef;
    if (Object.hasOwn(rawApp, "borderWidth")) {
      borderWidth = parseBorderWidthRef(
        rawApp.borderWidth,
        `${label}.appearance.borderWidth`,
        referenced,
      );
      if (borderColor.kind === "none" && borderWidth !== "none") {
        fail(
          `${label}.appearance.borderWidth cannot be "${borderWidth}" when borderColor is "none"`,
        );
      }
    } else if (borderColor.kind === "none") {
      borderWidth = "none";
    } else {
      borderWidth = parentAppearance.borderWidth === "none" ? "thin" : parentAppearance.borderWidth;
    }
    const shadow = shadowOverridden
      ? parseShadowRef(rawApp.shadow, `${label}.appearance.shadow`, referenced)
      : parentAppearance.shadow;
    const radius = Object.hasOwn(rawApp, "radius")
      ? parseCardRadiusRef(rawApp.radius, `${label}.appearance.radius`, referenced)
      : parentAppearance.radius;

    const rawStates =
      rawApp.states !== undefined ? asObject(rawApp.states, `${label}.appearance.states`) : {};
    checkAllowedKeys(rawStates, ["hover", "pressed", "selected"], `${label}.appearance.states`);

    const resolveCardState = (
      stateName: "hover" | "pressed",
      parentState: ResolvedCardState,
    ): ResolvedCardState => {
      const stateLabel = `${label}.appearance.states.${stateName}`;
      const rawState =
        rawStates[stateName] !== undefined ? asObject(rawStates[stateName], stateLabel) : {};
      checkAllowedKeys(rawState, ["background", "borderColor", "shadow"], stateLabel);
      let stateBg: ColorRef;
      if (Object.hasOwn(rawState, "background")) {
        stateBg = parseColorRef(
          rawState.background,
          `${stateLabel}.background`,
          { transparent: true },
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        );
      } else if (bgOverridden) {
        stateBg = background;
        warnings.push(
          `Card.${name}: rest background was overridden without states.${stateName}.background; falling back to rest background`,
        );
      } else {
        stateBg = parentState.background;
      }
      const stateBorder = Object.hasOwn(rawState, "borderColor")
        ? parseColorRef(
            rawState.borderColor,
            `${stateLabel}.borderColor`,
            { none: true },
            contract,
            custom.byFullPath,
            referenced,
            warnings,
          )
        : borderColorOverridden
          ? borderColor
          : parentState.borderColor;
      const stateShadow = Object.hasOwn(rawState, "shadow")
        ? parseShadowRef(rawState.shadow, `${stateLabel}.shadow`, referenced)
        : shadowOverridden
          ? shadow
          : parentState.shadow;
      return { background: stateBg, borderColor: stateBorder, shadow: stateShadow };
    };

    const hover = resolveCardState("hover", parentAppearance.states.hover);
    const pressed = resolveCardState("pressed", parentAppearance.states.pressed);

    const selLabel = `${label}.appearance.states.selected`;
    const rawSel = rawStates.selected !== undefined ? asObject(rawStates.selected, selLabel) : {};
    checkAllowedKeys(rawSel, ["background", "borderColor", "shadow"], selLabel);
    const selectedBg = Object.hasOwn(rawSel, "background")
      ? parseColorRef(
          rawSel.background,
          `${selLabel}.background`,
          { transparent: true },
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : bgOverridden
        ? background
        : parentAppearance.states.selected.background;
    // A selected card is always outlined so selection never relies on color tint alone.
    const selectedBorder = Object.hasOwn(rawSel, "borderColor")
      ? parseColorRef(
          rawSel.borderColor,
          `${selLabel}.borderColor`,
          {},
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.states.selected.borderColor;
    const selectedShadow = Object.hasOwn(rawSel, "shadow")
      ? parseShadowRef(rawSel.shadow, `${selLabel}.shadow`, referenced)
      : shadowOverridden
        ? shadow
        : parentAppearance.states.selected.shadow;
    const selected: ResolvedCardState = {
      background: selectedBg,
      borderColor: selectedBorder,
      shadow: selectedShadow,
    };

    const appearance: ResolvedCardAppearance = {
      background,
      borderColor,
      borderWidth,
      shadow,
      radius,
      states: { hover, pressed, selected },
    };
    const { surfaces, checkBorder } = parseContrastSurfaces(
      entry.contrast,
      `${label}.contrast`,
      contract,
      custom.byFullPath,
      referenced,
    );
    for (const ref of [
      background,
      borderColor,
      hover.background,
      hover.borderColor,
      pressed.background,
      pressed.borderColor,
      selected.background,
      selected.borderColor,
    ]) {
      const path = colorRefPath(ref);
      if (path) referenced.add(`color.${path}`);
    }
    if (borderWidth !== "none") referenced.add(`border.width.${borderWidth}`);
    if (shadow !== "none") referenced.add(`shadow.${shadow}`);
    if (hover.shadow !== "none") referenced.add(`shadow.${hover.shadow}`);
    if (pressed.shadow !== "none") referenced.add(`shadow.${pressed.shadow}`);
    if (selected.shadow !== "none") referenced.add(`shadow.${selected.shadow}`);
    referenced.add(radius === "inherit" ? "radius.lg" : `radius.${radius}`);

    const resolved: ResolvedCardVariant = {
      name,
      ...(typeof entry.description === "string" ? { description: entry.description } : {}),
      extends: entry.extends,
      base,
      chain,
      appliesTo: ["Card"],
      clients,
      appearance,
      contrastSurfaces: surfaces,
      checkBorder,
      referencedTokens: [...referenced].sort(),
    };
    resolvedCardMap.set(name, resolved);
    return resolved;
  }
  const cardVariants = Object.keys(rawCardVariants).map((name) => resolveCard(name, []));

  // ---- Chip variants ----
  const chipGroup =
    components.Chip !== undefined ? asObject(components.Chip, "variants.components.Chip") : {};
  checkAllowedKeys(chipGroup, ["variants"], "variants.components.Chip");
  const rawChipVariants =
    chipGroup.variants !== undefined
      ? asObject(chipGroup.variants, "variants.components.Chip.variants")
      : {};

  for (const name of Object.keys(rawChipVariants)) {
    if (!SLUG.test(name)) {
      fail(
        `variants.components.Chip.variants.${name}: variant name must match /^[a-z][a-z0-9-]*$/`,
      );
    }
    if (RESERVED_CHIP_VARIANT_NAMES.has(name)) {
      fail(
        `variants.components.Chip.variants.${name}: collides with built-in or reserved name "${name}"`,
      );
    }
  }

  const resolvedChipMap = new Map<string, ResolvedChipVariant>();
  function resolveChip(name: string, trail: string[]): ResolvedChipVariant {
    const existing = resolvedChipMap.get(name);
    if (existing) return existing;
    if (trail.includes(name)) {
      fail(
        `variants.components.Chip.variants.${name}: inheritance cycle detected (${[...trail, name].join(" -> ")})`,
      );
    }

    const label = `variants.components.Chip.variants.${name}`;
    const entry = asObject(rawChipVariants[name], label);
    checkAllowedKeys(entry, ["description", "extends", "clients", "appearance", "contrast"], label);
    if (entry.description !== undefined && typeof entry.description !== "string") {
      fail(`${label}.description must be a string`);
    }
    if (typeof entry.extends !== "string" || !entry.extends) {
      fail(
        `${label}.extends must name a built-in Chip variant (${BUILT_IN_CHIP_VARIANTS.join(", ")}) or another Chip variant in this manifest`,
      );
    }

    let parentAppearance: ResolvedChipAppearance;
    let base: BuiltInChipVariant;
    let chain: string[];
    if ((BUILT_IN_CHIP_VARIANTS as readonly string[]).includes(entry.extends)) {
      base = entry.extends as BuiltInChipVariant;
      parentAppearance = BUILT_IN_CHIP_APPEARANCES[base];
      chain = [base];
    } else if (Object.hasOwn(rawChipVariants, entry.extends)) {
      const parent = resolveChip(entry.extends, [...trail, name]);
      base = parent.base;
      parentAppearance = parent.appearance;
      chain = [entry.extends, ...parent.chain];
    } else {
      fail(
        `${label}.extends references unknown Chip variant "${entry.extends}" (expected one of ${BUILT_IN_CHIP_VARIANTS.join(", ")} or a variant in this manifest)`,
      );
    }

    const clients = parseClients(entry.clients, `${label}.clients`);
    const rawApp =
      entry.appearance !== undefined ? asObject(entry.appearance, `${label}.appearance`) : {};
    checkAllowedKeys(
      rawApp,
      ["background", "foreground", "borderColor", "borderWidth", "radius", "states"],
      `${label}.appearance`,
    );

    const referenced = new Set<string>();
    const bgOverridden = Object.hasOwn(rawApp, "background");
    const fgOverridden = Object.hasOwn(rawApp, "foreground");
    const borderColorOverridden = Object.hasOwn(rawApp, "borderColor");

    const background = bgOverridden
      ? parseColorRef(
          rawApp.background,
          `${label}.appearance.background`,
          { transparent: true },
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.background;
    const foreground = fgOverridden
      ? parseColorRef(
          rawApp.foreground,
          `${label}.appearance.foreground`,
          {},
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.foreground;
    const borderColor = borderColorOverridden
      ? parseColorRef(
          rawApp.borderColor,
          `${label}.appearance.borderColor`,
          { none: true },
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.borderColor;
    let borderWidth: BorderWidthRef;
    if (Object.hasOwn(rawApp, "borderWidth")) {
      borderWidth = parseBorderWidthRef(
        rawApp.borderWidth,
        `${label}.appearance.borderWidth`,
        referenced,
      );
      if (borderColor.kind === "none" && borderWidth !== "none") {
        fail(
          `${label}.appearance.borderWidth cannot be "${borderWidth}" when borderColor is "none"`,
        );
      }
    } else if (borderColor.kind === "none") {
      borderWidth = "none";
    } else {
      borderWidth = parentAppearance.borderWidth === "none" ? "thin" : parentAppearance.borderWidth;
    }
    const radius = Object.hasOwn(rawApp, "radius")
      ? parseSurfaceRadiusRef(rawApp.radius, `${label}.appearance.radius`, referenced)
      : parentAppearance.radius;

    const rawStates =
      rawApp.states !== undefined ? asObject(rawApp.states, `${label}.appearance.states`) : {};
    checkAllowedKeys(
      rawStates,
      ["hover", "pressed", "selected", "disabled"],
      `${label}.appearance.states`,
    );

    const resolveChipInteractive = (
      stateName: "hover" | "pressed",
      parentState: ResolvedChipState,
    ): ResolvedChipState => {
      const stateLabel = `${label}.appearance.states.${stateName}`;
      const rawState =
        rawStates[stateName] !== undefined ? asObject(rawStates[stateName], stateLabel) : {};
      checkAllowedKeys(rawState, ["background", "foreground", "borderColor"], stateLabel);
      let stateBg: ColorRef;
      if (Object.hasOwn(rawState, "background")) {
        stateBg = parseColorRef(
          rawState.background,
          `${stateLabel}.background`,
          { transparent: true },
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        );
      } else if (bgOverridden) {
        stateBg = background;
        warnings.push(
          `Chip.${name}: rest background was overridden without states.${stateName}.background; falling back to rest background`,
        );
      } else {
        stateBg = parentState.background;
      }
      const stateFg = Object.hasOwn(rawState, "foreground")
        ? parseColorRef(
            rawState.foreground,
            `${stateLabel}.foreground`,
            {},
            contract,
            custom.byFullPath,
            referenced,
            warnings,
          )
        : fgOverridden
          ? foreground
          : parentState.foreground;
      const stateBorder = Object.hasOwn(rawState, "borderColor")
        ? parseColorRef(
            rawState.borderColor,
            `${stateLabel}.borderColor`,
            { none: true },
            contract,
            custom.byFullPath,
            referenced,
            warnings,
          )
        : borderColorOverridden
          ? borderColor
          : parentState.borderColor;
      return { background: stateBg, foreground: stateFg, borderColor: stateBorder };
    };

    const hover = resolveChipInteractive("hover", parentAppearance.states.hover);
    const pressed = resolveChipInteractive("pressed", parentAppearance.states.pressed);

    const selLabel = `${label}.appearance.states.selected`;
    const rawSel = rawStates.selected !== undefined ? asObject(rawStates.selected, selLabel) : {};
    checkAllowedKeys(
      rawSel,
      ["background", "backgroundHover", "backgroundPressed", "foreground", "borderColor"],
      selLabel,
    );
    const selBgOverridden = Object.hasOwn(rawSel, "background");
    const selBg = selBgOverridden
      ? parseColorRef(
          rawSel.background,
          `${selLabel}.background`,
          { transparent: true },
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.states.selected.background;
    const selBgHover = Object.hasOwn(rawSel, "backgroundHover")
      ? parseColorRef(
          rawSel.backgroundHover,
          `${selLabel}.backgroundHover`,
          { transparent: true },
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : selBgOverridden
        ? selBg
        : parentAppearance.states.selected.backgroundHover;
    const selBgPressed = Object.hasOwn(rawSel, "backgroundPressed")
      ? parseColorRef(
          rawSel.backgroundPressed,
          `${selLabel}.backgroundPressed`,
          { transparent: true },
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : selBgOverridden
        ? selBg
        : parentAppearance.states.selected.backgroundPressed;
    const selFg = Object.hasOwn(rawSel, "foreground")
      ? parseColorRef(
          rawSel.foreground,
          `${selLabel}.foreground`,
          {},
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.states.selected.foreground;
    // A selected chip is always outlined in addition to its check mark and tint.
    const selBorder = Object.hasOwn(rawSel, "borderColor")
      ? parseColorRef(
          rawSel.borderColor,
          `${selLabel}.borderColor`,
          {},
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.states.selected.borderColor;
    const selected: ResolvedChipSelectedState = {
      background: selBg,
      backgroundHover: selBgHover,
      backgroundPressed: selBgPressed,
      foreground: selFg,
      borderColor: selBorder,
    };

    const disLabel = `${label}.appearance.states.disabled`;
    const rawDis = rawStates.disabled !== undefined ? asObject(rawStates.disabled, disLabel) : {};
    checkAllowedKeys(rawDis, ["background", "foreground", "borderColor"], disLabel);
    const disabledBg = Object.hasOwn(rawDis, "background")
      ? parseColorRef(
          rawDis.background,
          `${disLabel}.background`,
          { transparent: true },
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.states.disabled.background;
    const disabledFg = Object.hasOwn(rawDis, "foreground")
      ? parseColorRef(
          rawDis.foreground,
          `${disLabel}.foreground`,
          {},
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.states.disabled.foreground;
    const disabledBorder = Object.hasOwn(rawDis, "borderColor")
      ? parseColorRef(
          rawDis.borderColor,
          `${disLabel}.borderColor`,
          { none: true },
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.states.disabled.borderColor;
    const disabled: ResolvedChipDisabledState = {
      background: disabledBg,
      foreground: disabledFg,
      borderColor: disabledBorder,
    };

    const appearance: ResolvedChipAppearance = {
      background,
      foreground,
      borderColor,
      borderWidth,
      radius,
      states: { hover, pressed, selected, disabled },
    };
    const { surfaces, checkBorder } = parseContrastSurfaces(
      entry.contrast,
      `${label}.contrast`,
      contract,
      custom.byFullPath,
      referenced,
    );
    for (const ref of [
      background,
      foreground,
      borderColor,
      hover.background,
      hover.foreground,
      hover.borderColor,
      pressed.background,
      pressed.foreground,
      pressed.borderColor,
      selected.background,
      selected.backgroundHover,
      selected.backgroundPressed,
      selected.foreground,
      selected.borderColor,
      disabled.background,
      disabled.foreground,
      disabled.borderColor,
    ]) {
      const path = colorRefPath(ref);
      if (path) referenced.add(`color.${path}`);
    }
    if (borderWidth !== "none") referenced.add(`border.width.${borderWidth}`);
    referenced.add(radius === "inherit" ? "radius.full" : `radius.${radius}`);

    const resolved: ResolvedChipVariant = {
      name,
      ...(typeof entry.description === "string" ? { description: entry.description } : {}),
      extends: entry.extends,
      base,
      chain,
      appliesTo: ["Chip"],
      clients,
      appearance,
      contrastSurfaces: surfaces,
      checkBorder,
      referencedTokens: [...referenced].sort(),
    };
    resolvedChipMap.set(name, resolved);
    return resolved;
  }
  const chipVariants = Object.keys(rawChipVariants).map((name) => resolveChip(name, []));

  // ---- Tooltip variants (pointer-only) ----
  const tooltipGroup =
    components.Tooltip !== undefined
      ? asObject(components.Tooltip, "variants.components.Tooltip")
      : {};
  checkAllowedKeys(tooltipGroup, ["variants"], "variants.components.Tooltip");
  const rawTooltipVariants =
    tooltipGroup.variants !== undefined
      ? asObject(tooltipGroup.variants, "variants.components.Tooltip.variants")
      : {};

  for (const name of Object.keys(rawTooltipVariants)) {
    if (!SLUG.test(name)) {
      fail(
        `variants.components.Tooltip.variants.${name}: variant name must match /^[a-z][a-z0-9-]*$/`,
      );
    }
    if (RESERVED_TOOLTIP_VARIANT_NAMES.has(name)) {
      fail(
        `variants.components.Tooltip.variants.${name}: collides with built-in or reserved name "${name}"`,
      );
    }
  }

  const resolvedTooltipMap = new Map<string, ResolvedTooltipVariant>();
  function resolveTooltip(name: string, trail: string[]): ResolvedTooltipVariant {
    const existing = resolvedTooltipMap.get(name);
    if (existing) return existing;
    if (trail.includes(name)) {
      fail(
        `variants.components.Tooltip.variants.${name}: inheritance cycle detected (${[...trail, name].join(" -> ")})`,
      );
    }

    const label = `variants.components.Tooltip.variants.${name}`;
    const entry = asObject(rawTooltipVariants[name], label);
    checkAllowedKeys(entry, ["description", "extends", "clients", "appearance", "contrast"], label);
    if (entry.description !== undefined && typeof entry.description !== "string") {
      fail(`${label}.description must be a string`);
    }
    if (typeof entry.extends !== "string" || !entry.extends) {
      fail(
        `${label}.extends must name a built-in Tooltip variant (${BUILT_IN_TOOLTIP_VARIANTS.join(", ")}) or another Tooltip variant in this manifest`,
      );
    }

    let parentAppearance: ResolvedTooltipAppearance;
    let base: BuiltInTooltipVariant;
    let chain: string[];
    if ((BUILT_IN_TOOLTIP_VARIANTS as readonly string[]).includes(entry.extends)) {
      base = entry.extends as BuiltInTooltipVariant;
      parentAppearance = BUILT_IN_TOOLTIP_APPEARANCES[base];
      chain = [base];
    } else if (Object.hasOwn(rawTooltipVariants, entry.extends)) {
      const parent = resolveTooltip(entry.extends, [...trail, name]);
      base = parent.base;
      parentAppearance = parent.appearance;
      chain = [entry.extends, ...parent.chain];
    } else {
      fail(
        `${label}.extends references unknown Tooltip variant "${entry.extends}" (expected one of ${BUILT_IN_TOOLTIP_VARIANTS.join(", ")} or a variant in this manifest)`,
      );
    }

    const clients = parsePointerClients(entry.clients, `${label}.clients`);
    const rawApp =
      entry.appearance !== undefined ? asObject(entry.appearance, `${label}.appearance`) : {};
    checkAllowedKeys(
      rawApp,
      ["background", "foreground", "borderColor", "borderWidth", "shadow", "radius"],
      `${label}.appearance`,
    );

    const referenced = new Set<string>();
    // Tooltips float over arbitrary page content, so transparent backgrounds are rejected.
    const background = Object.hasOwn(rawApp, "background")
      ? parseColorRef(
          rawApp.background,
          `${label}.appearance.background`,
          {},
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.background;
    const foreground = Object.hasOwn(rawApp, "foreground")
      ? parseColorRef(
          rawApp.foreground,
          `${label}.appearance.foreground`,
          {},
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.foreground;
    const borderColor = Object.hasOwn(rawApp, "borderColor")
      ? parseColorRef(
          rawApp.borderColor,
          `${label}.appearance.borderColor`,
          { none: true },
          contract,
          custom.byFullPath,
          referenced,
          warnings,
        )
      : parentAppearance.borderColor;
    let borderWidth: BorderWidthRef;
    if (Object.hasOwn(rawApp, "borderWidth")) {
      borderWidth = parseBorderWidthRef(
        rawApp.borderWidth,
        `${label}.appearance.borderWidth`,
        referenced,
      );
      if (borderColor.kind === "none" && borderWidth !== "none") {
        fail(
          `${label}.appearance.borderWidth cannot be "${borderWidth}" when borderColor is "none"`,
        );
      }
    } else if (borderColor.kind === "none") {
      borderWidth = "none";
    } else {
      borderWidth = parentAppearance.borderWidth === "none" ? "thin" : parentAppearance.borderWidth;
    }
    const shadow = Object.hasOwn(rawApp, "shadow")
      ? parseShadowRef(rawApp.shadow, `${label}.appearance.shadow`, referenced)
      : parentAppearance.shadow;
    const radius = Object.hasOwn(rawApp, "radius")
      ? parseSurfaceRadiusRef(rawApp.radius, `${label}.appearance.radius`, referenced)
      : parentAppearance.radius;

    const appearance: ResolvedTooltipAppearance = {
      background,
      foreground,
      borderColor,
      borderWidth,
      shadow,
      radius,
    };
    const { surfaces, checkBorder } = parseContrastSurfaces(
      entry.contrast,
      `${label}.contrast`,
      contract,
      custom.byFullPath,
      referenced,
    );
    for (const ref of [background, foreground, borderColor]) {
      const path = colorRefPath(ref);
      if (path) referenced.add(`color.${path}`);
    }
    if (borderWidth !== "none") referenced.add(`border.width.${borderWidth}`);
    if (shadow !== "none") referenced.add(`shadow.${shadow}`);
    referenced.add(radius === "inherit" ? "radius.sm" : `radius.${radius}`);

    const resolved: ResolvedTooltipVariant = {
      name,
      ...(typeof entry.description === "string" ? { description: entry.description } : {}),
      extends: entry.extends,
      base,
      chain,
      appliesTo: ["Tooltip"],
      clients,
      appearance,
      contrastSurfaces: surfaces,
      checkBorder,
      referencedTokens: [...referenced].sort(),
    };
    resolvedTooltipMap.set(name, resolved);
    return resolved;
  }
  const tooltipVariants = Object.keys(rawTooltipVariants).map((name) => resolveTooltip(name, []));

  if (
    buttonVariants.length === 0 &&
    badgeTones.length === 0 &&
    bannerTones.length === 0 &&
    textVariants.length === 0 &&
    cardVariants.length === 0 &&
    chipVariants.length === 0 &&
    tooltipVariants.length === 0
  ) {
    fail(
      "variants.components must declare at least one Button, Badge, Banner, Text, Card, Chip, or Tooltip extension",
    );
  }

  return {
    manifest: {
      schemaVersion: VARIANT_SCHEMA_VERSION,
      contractVersion: root.contractVersion,
      ...(extensionId ? { extensionId } : {}),
      customTokens: custom.tokens,
      buttonVariants,
      badgeTones,
      bannerTones,
      textVariants,
      cardVariants,
      chipVariants,
      tooltipVariants,
      warnings,
    },
    combinedModel,
  };
}

function isTranslucent(model: Model, path: string): boolean {
  const token = model.colors.find((entry) => entry.path.join(".") === path);
  if (!token) return false;
  return MODES.some(
    (mode) => colorAt(token, mode, false).a < 1 || colorAt(token, mode, true).a < 1,
  );
}

function pairsForForegroundOnBg(
  model: Model,
  foregroundPath: string,
  backgroundRef: ColorRef,
  surfaces: string[],
  minimum: number,
): ContrastPair[] {
  if (backgroundRef.kind === "transparent" || backgroundRef.kind === "none") {
    return surfaces.map((surface) =>
      surface === "any"
        ? { foreground: foregroundPath, background: [], minimum, over: [WHITE, BLACK] }
        : { foreground: foregroundPath, background: surface, minimum },
    );
  }
  const bgPath = colorRefPath(backgroundRef);
  if (!bgPath) return [];
  if (isTranslucent(model, bgPath)) {
    return surfaces.map((surface) =>
      surface === "any"
        ? { foreground: foregroundPath, background: [bgPath], minimum, over: [WHITE, BLACK] }
        : { foreground: foregroundPath, background: [surface, bgPath], minimum },
    );
  }
  return [{ foreground: foregroundPath, background: bgPath, minimum }];
}

/**
 * Checks WCAG contrast of every resolved custom variant across rest, hover, pressed, selected
 * (including selected border at 3:1), and optional decorative border checks in light, dark, and
 * more-contrast modes.
 */
export function checkVariantContrast(
  manifest: ResolvedVariantManifest,
  combinedModel: Model,
): string[] {
  const failures: string[] = [];

  for (const variant of manifest.buttonVariants) {
    const { appearance, contrastSurfaces, checkBorder, name } = variant;
    const run = (stateLabel: string, pairs: ContrastPair[]) => {
      for (const failure of checkContrastPairs(combinedModel, pairs)) {
        failures.push(`Button.${name} (${stateLabel}): ${failure}`);
      }
    };

    const restFg = colorRefPath(appearance.foreground);
    if (restFg) {
      run(
        "rest",
        pairsForForegroundOnBg(
          combinedModel,
          restFg,
          appearance.background,
          contrastSurfaces,
          TEXT,
        ),
      );
    }

    const hoverFg = colorRefPath(appearance.states.hover.foreground);
    if (hoverFg) {
      run(
        "hover",
        pairsForForegroundOnBg(
          combinedModel,
          hoverFg,
          appearance.states.hover.background,
          contrastSurfaces,
          TEXT,
        ),
      );
    }

    const pressedFg = colorRefPath(appearance.states.pressed.foreground);
    if (pressedFg) {
      run(
        "pressed",
        pairsForForegroundOnBg(
          combinedModel,
          pressedFg,
          appearance.states.pressed.background,
          contrastSurfaces,
          TEXT,
        ),
      );
    }

    if (checkBorder) {
      const restBorder = colorRefPath(appearance.borderColor);
      if (restBorder) {
        run(
          "border",
          pairsForForegroundOnBg(
            combinedModel,
            restBorder,
            { kind: "transparent" },
            contrastSurfaces,
            PART,
          ),
        );
      }
    }

    if (appearance.states.selected) {
      const sel = appearance.states.selected;
      const selFg = colorRefPath(sel.foreground);
      if (selFg) {
        run(
          "selected",
          pairsForForegroundOnBg(combinedModel, selFg, sel.background, contrastSurfaces, TEXT),
        );
        run(
          "selected hover",
          pairsForForegroundOnBg(combinedModel, selFg, sel.backgroundHover, contrastSurfaces, TEXT),
        );
        run(
          "selected pressed",
          pairsForForegroundOnBg(
            combinedModel,
            selFg,
            sel.backgroundPressed,
            contrastSurfaces,
            TEXT,
          ),
        );
      }
      const selBorder = colorRefPath(sel.borderColor);
      if (selBorder) {
        run("selected border", [
          ...pairsForForegroundOnBg(
            combinedModel,
            selBorder,
            sel.background,
            contrastSurfaces,
            PART,
          ),
          ...pairsForForegroundOnBg(
            combinedModel,
            selBorder,
            { kind: "transparent" },
            contrastSurfaces,
            PART,
          ),
        ]);
      }
    }
  }

  for (const tone of manifest.badgeTones) {
    const { appearance, contrastSurfaces, checkBorder, name } = tone;
    const run = (stateLabel: string, pairs: ContrastPair[]) => {
      for (const failure of checkContrastPairs(combinedModel, pairs)) {
        failures.push(`Badge.${name} (${stateLabel}): ${failure}`);
      }
    };
    const fg = colorRefPath(appearance.foreground);
    if (fg) {
      run(
        "rest",
        pairsForForegroundOnBg(combinedModel, fg, appearance.background, contrastSurfaces, TEXT),
      );
    }
    if (checkBorder) {
      const border = colorRefPath(appearance.borderColor);
      if (border) {
        run(
          "border",
          pairsForForegroundOnBg(
            combinedModel,
            border,
            { kind: "transparent" },
            contrastSurfaces,
            PART,
          ),
        );
      }
    }
  }

  for (const tone of manifest.bannerTones) {
    const { appearance, contrastSurfaces, checkBorder, name } = tone;
    const run = (stateLabel: string, pairs: ContrastPair[]) => {
      for (const failure of checkContrastPairs(combinedModel, pairs)) {
        failures.push(`Banner.${name} (${stateLabel}): ${failure}`);
      }
    };
    const fg = colorRefPath(appearance.foreground);
    if (fg) {
      run(
        "text",
        pairsForForegroundOnBg(combinedModel, fg, appearance.background, contrastSurfaces, TEXT),
      );
    }
    const accent = colorRefPath(appearance.accent);
    if (accent) {
      run(
        "accent",
        pairsForForegroundOnBg(
          combinedModel,
          accent,
          appearance.background,
          contrastSurfaces,
          PART,
        ),
      );
    }
    if (checkBorder) {
      const border = colorRefPath(appearance.borderColor);
      if (border) {
        run(
          "border",
          pairsForForegroundOnBg(
            combinedModel,
            border,
            { kind: "transparent" },
            contrastSurfaces,
            PART,
          ),
        );
      }
    }
  }

  for (const variant of manifest.textVariants) {
    const { appearance, contrastSurfaces, name } = variant;
    if (appearance.color.kind === "inherit") continue;
    const fg = colorRefPath(appearance.color);
    if (!fg) continue;
    const sizePx = FONT_SIZE_PX[appearance.fontSize];
    const weightNum = FONT_WEIGHT_NUM[appearance.fontWeight];
    // WCAG AA large text: >= 24px (18pt) or >= 18.67px (14pt) bold.
    const minimum = sizePx >= 24 || (sizePx >= 18.67 && weightNum >= 700) ? PART : TEXT;
    const pairs = pairsForForegroundOnBg(
      combinedModel,
      fg,
      { kind: "transparent" },
      contrastSurfaces,
      minimum,
    );
    for (const failure of checkContrastPairs(combinedModel, pairs)) {
      failures.push(`Text.${name} (color): ${failure}`);
    }
  }

  for (const variant of manifest.cardVariants) {
    const { appearance, contrastSurfaces, checkBorder, name } = variant;
    const run = (stateLabel: string, pairs: ContrastPair[]) => {
      for (const failure of checkContrastPairs(combinedModel, pairs)) {
        failures.push(`Card.${name} (${stateLabel}): ${failure}`);
      }
    };
    const checkCardText = (stateLabel: string, bg: ColorRef) => {
      for (const textPath of ["text.primary", "text.secondary"] as const) {
        run(
          `${stateLabel} ${textPath}`,
          pairsForForegroundOnBg(combinedModel, textPath, bg, contrastSurfaces, TEXT),
        );
      }
    };
    checkCardText("rest", appearance.background);
    checkCardText("hover", appearance.states.hover.background);
    checkCardText("pressed", appearance.states.pressed.background);
    checkCardText("selected", appearance.states.selected.background);

    const selBorder = colorRefPath(appearance.states.selected.borderColor);
    if (selBorder) {
      run("selected border", [
        ...pairsForForegroundOnBg(
          combinedModel,
          selBorder,
          appearance.states.selected.background,
          contrastSurfaces,
          PART,
        ),
        ...pairsForForegroundOnBg(
          combinedModel,
          selBorder,
          { kind: "transparent" },
          contrastSurfaces,
          PART,
        ),
      ]);
    }
    if (checkBorder) {
      const restBorder = colorRefPath(appearance.borderColor);
      if (restBorder) {
        run(
          "border",
          pairsForForegroundOnBg(
            combinedModel,
            restBorder,
            { kind: "transparent" },
            contrastSurfaces,
            PART,
          ),
        );
      }
    }
  }

  for (const variant of manifest.chipVariants) {
    const { appearance, contrastSurfaces, checkBorder, name } = variant;
    const run = (stateLabel: string, pairs: ContrastPair[]) => {
      for (const failure of checkContrastPairs(combinedModel, pairs)) {
        failures.push(`Chip.${name} (${stateLabel}): ${failure}`);
      }
    };
    const restFg = colorRefPath(appearance.foreground);
    if (restFg) {
      run(
        "rest",
        pairsForForegroundOnBg(
          combinedModel,
          restFg,
          appearance.background,
          contrastSurfaces,
          TEXT,
        ),
      );
    }
    const hoverFg = colorRefPath(appearance.states.hover.foreground);
    if (hoverFg) {
      run(
        "hover",
        pairsForForegroundOnBg(
          combinedModel,
          hoverFg,
          appearance.states.hover.background,
          contrastSurfaces,
          TEXT,
        ),
      );
    }
    const pressedFg = colorRefPath(appearance.states.pressed.foreground);
    if (pressedFg) {
      run(
        "pressed",
        pairsForForegroundOnBg(
          combinedModel,
          pressedFg,
          appearance.states.pressed.background,
          contrastSurfaces,
          TEXT,
        ),
      );
    }
    const sel = appearance.states.selected;
    const selFg = colorRefPath(sel.foreground);
    if (selFg) {
      run(
        "selected",
        pairsForForegroundOnBg(combinedModel, selFg, sel.background, contrastSurfaces, TEXT),
      );
      run(
        "selected hover",
        pairsForForegroundOnBg(combinedModel, selFg, sel.backgroundHover, contrastSurfaces, TEXT),
      );
      run(
        "selected pressed",
        pairsForForegroundOnBg(combinedModel, selFg, sel.backgroundPressed, contrastSurfaces, TEXT),
      );
    }
    const selBorder = colorRefPath(sel.borderColor);
    if (selBorder) {
      run("selected border", [
        ...pairsForForegroundOnBg(combinedModel, selBorder, sel.background, contrastSurfaces, PART),
        ...pairsForForegroundOnBg(
          combinedModel,
          selBorder,
          { kind: "transparent" },
          contrastSurfaces,
          PART,
        ),
      ]);
    }
    if (checkBorder) {
      const restBorder = colorRefPath(appearance.borderColor);
      if (restBorder) {
        run(
          "border",
          pairsForForegroundOnBg(
            combinedModel,
            restBorder,
            { kind: "transparent" },
            contrastSurfaces,
            PART,
          ),
        );
      }
    }
  }

  for (const variant of manifest.tooltipVariants) {
    const { appearance, contrastSurfaces, checkBorder, name } = variant;
    const run = (stateLabel: string, pairs: ContrastPair[]) => {
      for (const failure of checkContrastPairs(combinedModel, pairs)) {
        failures.push(`Tooltip.${name} (${stateLabel}): ${failure}`);
      }
    };
    const fg = colorRefPath(appearance.foreground);
    if (fg) {
      run(
        "text",
        pairsForForegroundOnBg(combinedModel, fg, appearance.background, contrastSurfaces, TEXT),
      );
    }
    if (checkBorder) {
      const border = colorRefPath(appearance.borderColor);
      if (border) {
        run(
          "border",
          pairsForForegroundOnBg(
            combinedModel,
            border,
            { kind: "transparent" },
            contrastSurfaces,
            PART,
          ),
        );
      }
    }
  }

  return failures;
}

/** Validates a variant manifest and checks all contrast pairs (with optional strict warnings). */
export function checkVariants(
  input: unknown,
  model: Model,
  contract: Contract,
  options?: { strict?: boolean },
): { result: VariantCheckResult; manifest: ResolvedVariantManifest } {
  const { manifest, combinedModel } = resolveVariantManifest(input, model, contract);
  const failures = checkVariantContrast(manifest, combinedModel);
  if (options?.strict && manifest.warnings.length > 0) {
    failures.push(...manifest.warnings.map((warning) => `strict warning: ${warning}`));
  }
  const result: VariantCheckResult = {
    version: contract.version,
    schemaVersion: manifest.schemaVersion,
    ...(manifest.extensionId ? { extensionId: manifest.extensionId } : {}),
    ok: failures.length === 0,
    variants: [
      ...manifest.buttonVariants.map((variant) => ({
        component: "Button" as const,
        appliesTo: variant.appliesTo,
        name: variant.name,
        ...(variant.description ? { description: variant.description } : {}),
        extends: variant.extends,
        base: variant.base,
        chain: variant.chain,
        clients: variant.clients,
        tokens: variant.referencedTokens,
        contrastSurfaces: variant.contrastSurfaces,
        hasSelectedState: variant.appearance.states.selected !== null,
      })),
      ...manifest.badgeTones.map((tone) => ({
        component: "Badge" as const,
        appliesTo: tone.appliesTo,
        name: tone.name,
        ...(tone.description ? { description: tone.description } : {}),
        extends: tone.extends,
        base: tone.base,
        chain: tone.chain,
        clients: tone.clients,
        tokens: tone.referencedTokens,
        contrastSurfaces: tone.contrastSurfaces,
        hasSelectedState: false as const,
      })),
      ...manifest.bannerTones.map((tone) => ({
        component: "Banner" as const,
        appliesTo: tone.appliesTo,
        name: tone.name,
        ...(tone.description ? { description: tone.description } : {}),
        extends: tone.extends,
        base: tone.base,
        chain: tone.chain,
        clients: tone.clients,
        tokens: tone.referencedTokens,
        contrastSurfaces: tone.contrastSurfaces,
        hasSelectedState: false as const,
      })),
      ...manifest.textVariants.map((variant) => ({
        component: "Text" as const,
        appliesTo: variant.appliesTo,
        name: variant.name,
        ...(variant.description ? { description: variant.description } : {}),
        extends: variant.extends,
        base: variant.base,
        chain: variant.chain,
        clients: variant.clients,
        tokens: variant.referencedTokens,
        contrastSurfaces: variant.contrastSurfaces,
        hasSelectedState: false as const,
      })),
      ...manifest.cardVariants.map((variant) => ({
        component: "Card" as const,
        appliesTo: variant.appliesTo,
        name: variant.name,
        ...(variant.description ? { description: variant.description } : {}),
        extends: variant.extends,
        base: variant.base,
        chain: variant.chain,
        clients: variant.clients,
        tokens: variant.referencedTokens,
        contrastSurfaces: variant.contrastSurfaces,
        hasSelectedState: true as const,
      })),
      ...manifest.chipVariants.map((variant) => ({
        component: "Chip" as const,
        appliesTo: variant.appliesTo,
        name: variant.name,
        ...(variant.description ? { description: variant.description } : {}),
        extends: variant.extends,
        base: variant.base,
        chain: variant.chain,
        clients: variant.clients,
        tokens: variant.referencedTokens,
        contrastSurfaces: variant.contrastSurfaces,
        hasSelectedState: true as const,
      })),
      ...manifest.tooltipVariants.map((variant) => ({
        component: "Tooltip" as const,
        appliesTo: variant.appliesTo,
        name: variant.name,
        ...(variant.description ? { description: variant.description } : {}),
        extends: variant.extends,
        base: variant.base,
        chain: variant.chain,
        clients: variant.clients,
        tokens: variant.referencedTokens,
        contrastSurfaces: variant.contrastSurfaces,
        hasSelectedState: false as const,
      })),
    ],
    customTokens: manifest.customTokens.map((token) => ({
      path: `color.${token.name}`,
      ...(token.aliasOf ? { aliasOf: `color.${token.aliasOf}` } : {}),
      hasMoreContrast: token.hasMore,
    })),
    failures,
    warnings: manifest.warnings,
  };
  return { result, manifest };
}
