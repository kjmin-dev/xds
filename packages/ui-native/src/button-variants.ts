import type { ColorName, Theme } from "@acme/tokens";
import type { TextStyle } from "react-native";
import type { Colors, Contrast } from "./theme.ts";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type BadgeTone = "neutral" | "accent" | "success" | "warning" | "danger" | "overlay";
export type BannerTone = "info" | "success" | "warning" | "danger";
export type TextVariant =
  | "display"
  | "title"
  | "heading"
  | "body"
  | "body-strong"
  | "label"
  | "detail"
  | "footnote";

export type TextFontFamilyRef = "sans" | "mono";
export type TextFontSizeRef = "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
export type TextFontWeightRef = "regular" | "medium" | "semibold" | "bold";
export type TextLineHeightRef = "tight" | "snug" | "normal";

export type TextColorRef = "inherit" | ButtonColorRef;

export type TextAppearanceSpec = {
  readonly fontFamily: TextFontFamilyRef;
  readonly fontSize: TextFontSizeRef;
  readonly fontWeight: TextFontWeightRef;
  readonly lineHeight: TextLineHeightRef;
  readonly letterSpacing: number;
  readonly color: TextColorRef;
};

export type CustomTextVariant<Name extends string = string> = {
  readonly kind: "xds-text-variant";
  readonly name: Name;
  readonly base: TextVariant;
  readonly description?: string;
  readonly appearance: TextAppearanceSpec;
};

export type TextVariantStyle = TextVariant | CustomTextVariant;

export type BadgeAppearanceSpec = {
  readonly background: ButtonColorRef;
  readonly foreground: ButtonColorRef;
  readonly borderColor: ButtonColorRef;
  readonly borderWidth: ButtonBorderWidthRef;
};

export type CustomBadgeTone<Name extends string = string> = {
  readonly kind: "xds-badge-tone";
  readonly name: Name;
  readonly base: BadgeTone;
  readonly description?: string;
  readonly appearance: BadgeAppearanceSpec;
};

export type BadgeToneStyle = BadgeTone | CustomBadgeTone;

export type BannerAppearanceSpec = {
  readonly background: ButtonColorRef;
  readonly foreground: ButtonColorRef;
  readonly accent: ButtonColorRef;
  readonly borderColor: ButtonColorRef;
  readonly borderWidth: ButtonBorderWidthRef;
};

export type CustomBannerTone<Name extends string = string> = {
  readonly kind: "xds-banner-tone";
  readonly name: Name;
  readonly base: BannerTone;
  readonly description?: string;
  readonly appearance: BannerAppearanceSpec;
};

export type BannerToneStyle = BannerTone | CustomBannerTone;

export type ButtonColorRef =
  | "transparent"
  | "none"
  | { readonly token: ColorName }
  | {
      readonly custom: string;
      readonly light: string;
      readonly dark: string;
      readonly lightMore?: string;
      readonly darkMore?: string;
    };

export type ButtonBorderWidthRef = "none" | "thin" | "thick";
export type ButtonShadowRef = "none" | "subtle" | "raised" | "overlay";
export type ButtonRadiusRef = "inherit" | "sm" | "md" | "lg" | "xl" | "full";

export type ButtonStateSpec = {
  readonly background: ButtonColorRef;
  readonly foreground: ButtonColorRef;
  readonly borderColor: ButtonColorRef;
  readonly shadow: ButtonShadowRef;
};

export type ButtonSelectedStateSpec = {
  readonly background: ButtonColorRef;
  readonly backgroundHover: ButtonColorRef;
  readonly backgroundPressed: ButtonColorRef;
  readonly foreground: ButtonColorRef;
  readonly borderColor: ButtonColorRef;
  readonly shadow: ButtonShadowRef;
  readonly fillIcon: boolean;
};

export type ButtonDisabledStateSpec = {
  readonly background: ButtonColorRef;
  readonly foreground: ButtonColorRef;
  readonly borderColor: ButtonColorRef;
};

export type ButtonAppearanceSpec = {
  readonly background: ButtonColorRef;
  readonly foreground: ButtonColorRef;
  readonly borderColor: ButtonColorRef;
  readonly borderWidth: ButtonBorderWidthRef;
  readonly shadow: ButtonShadowRef;
  readonly radius: ButtonRadiusRef;
  readonly states: {
    readonly hover: ButtonStateSpec;
    readonly pressed: ButtonStateSpec;
    readonly selected: ButtonSelectedStateSpec | null;
    readonly disabled: ButtonDisabledStateSpec;
  };
  readonly reserveBorderWhenSelectable: boolean;
};

/**
 * A validated, project-defined visual variant for `Button` and `IconButton`, typically generated
 * by `xds export-variants --format react-native` or constructed with `defineButtonVariant()`.
 */
export type CustomButtonVariant<Name extends string = string> = {
  readonly kind: "xds-button-variant";
  readonly name: Name;
  readonly base: ButtonVariant;
  readonly description?: string;
  readonly appearance: ButtonAppearanceSpec;
};

/** Either a built-in `ButtonVariant` or a typed project-defined `CustomButtonVariant`. */
export type ButtonVariantStyle = ButtonVariant | CustomButtonVariant;

const BUILT_IN_VARIANTS = new Set<string>(["primary", "secondary", "ghost", "danger"]);
const BUILT_IN_BADGE_TONES = new Set<string>([
  "neutral",
  "accent",
  "success",
  "warning",
  "danger",
  "overlay",
]);
const BUILT_IN_BANNER_TONES = new Set<string>(["info", "success", "warning", "danger"]);
const CUSTOM_NAME = /^[a-z][a-z0-9-]*$/;

export function isCustomBadgeTone(value: unknown): value is CustomBadgeTone {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { kind?: unknown }).kind === "xds-badge-tone" &&
    typeof (value as { name?: unknown }).name === "string" &&
    typeof (value as { appearance?: unknown }).appearance === "object" &&
    (value as { appearance?: unknown }).appearance !== null
  );
}

export function defineBadgeTone<Name extends string>(
  tone: Omit<CustomBadgeTone<Name>, "kind">,
): CustomBadgeTone<Name> {
  if (!CUSTOM_NAME.test(tone.name)) {
    throw new Error(
      `Invalid custom Badge tone name "${tone.name}": expected lowercase letters, digits, and hyphens starting with a letter`,
    );
  }
  if (BUILT_IN_BADGE_TONES.has(tone.name)) {
    throw new Error(`Custom Badge tone name "${tone.name}" collides with a built-in tone`);
  }
  if (!BUILT_IN_BADGE_TONES.has(tone.base)) {
    throw new Error(`Custom Badge tone "${tone.name}" has unknown base "${String(tone.base)}"`);
  }
  return Object.freeze({ ...tone, kind: "xds-badge-tone" as const });
}

export function isCustomBannerTone(value: unknown): value is CustomBannerTone {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { kind?: unknown }).kind === "xds-banner-tone" &&
    typeof (value as { name?: unknown }).name === "string" &&
    typeof (value as { appearance?: unknown }).appearance === "object" &&
    (value as { appearance?: unknown }).appearance !== null
  );
}

export function defineBannerTone<Name extends string>(
  tone: Omit<CustomBannerTone<Name>, "kind">,
): CustomBannerTone<Name> {
  if (!CUSTOM_NAME.test(tone.name)) {
    throw new Error(
      `Invalid custom Banner tone name "${tone.name}": expected lowercase letters, digits, and hyphens starting with a letter`,
    );
  }
  if (BUILT_IN_BANNER_TONES.has(tone.name)) {
    throw new Error(`Custom Banner tone name "${tone.name}" collides with a built-in tone`);
  }
  if (!BUILT_IN_BANNER_TONES.has(tone.base)) {
    throw new Error(`Custom Banner tone "${tone.name}" has unknown base "${String(tone.base)}"`);
  }
  return Object.freeze({ ...tone, kind: "xds-banner-tone" as const });
}

export function resolveBadgeAppearance(
  tone: BadgeToneStyle,
  colors: Colors,
  theme: Theme,
  scheme: "light" | "dark",
  contrast: Contrast,
): { background: string; text: string; borderColor?: string; borderWidth: number } {
  if (isCustomBadgeTone(tone)) {
    const { appearance } = tone;
    const borderColor = resolveColorRef(appearance.borderColor, colors, scheme, contrast);
    const borderWidth = borderColor ? resolveBorderWidth(appearance.borderWidth, theme) : 0;
    return {
      background: resolveFill(appearance.background, colors, scheme, contrast),
      text: resolveFill(appearance.foreground, colors, scheme, contrast),
      borderColor,
      borderWidth,
    };
  }
  switch (tone) {
    case "neutral":
      return {
        background: colors.badgeNeutralBackground,
        text: colors.badgeNeutralText,
        borderWidth: 0,
      };
    case "accent":
      return {
        background: colors.badgeAccentBackground,
        text: colors.badgeAccentText,
        borderWidth: 0,
      };
    case "success":
      return {
        background: colors.badgeSuccessBackground,
        text: colors.badgeSuccessText,
        borderWidth: 0,
      };
    case "warning":
      return {
        background: colors.badgeWarningBackground,
        text: colors.badgeWarningText,
        borderWidth: 0,
      };
    case "danger":
      return {
        background: colors.badgeDangerBackground,
        text: colors.badgeDangerText,
        borderWidth: 0,
      };
    case "overlay":
      return {
        background: colors.badgeOverlayBackground,
        text: colors.badgeOverlayText,
        borderWidth: 0,
      };
  }
}

export function resolveBannerAppearance(
  tone: BannerToneStyle,
  colors: Colors,
  theme: Theme,
  scheme: "light" | "dark",
  contrast: Contrast,
): {
  base: BannerTone;
  background: string;
  text: string;
  accent: string;
  borderColor?: string;
  borderWidth: number;
} {
  if (isCustomBannerTone(tone)) {
    const { appearance } = tone;
    const borderColor = resolveColorRef(appearance.borderColor, colors, scheme, contrast);
    const borderWidth = borderColor ? resolveBorderWidth(appearance.borderWidth, theme) : 0;
    return {
      base: tone.base,
      background: resolveFill(appearance.background, colors, scheme, contrast),
      text: resolveFill(appearance.foreground, colors, scheme, contrast),
      accent: resolveFill(appearance.accent, colors, scheme, contrast),
      borderColor,
      borderWidth,
    };
  }
  switch (tone) {
    case "info":
      return {
        base: "info",
        background: colors.bannerInfoBackground,
        text: colors.bannerText,
        accent: colors.bannerInfoAccent,
        borderWidth: 0,
      };
    case "success":
      return {
        base: "success",
        background: colors.bannerSuccessBackground,
        text: colors.bannerText,
        accent: colors.bannerSuccessAccent,
        borderWidth: 0,
      };
    case "warning":
      return {
        base: "warning",
        background: colors.bannerWarningBackground,
        text: colors.bannerText,
        accent: colors.bannerWarningAccent,
        borderWidth: 0,
      };
    case "danger":
      return {
        base: "danger",
        background: colors.bannerDangerBackground,
        text: colors.bannerText,
        accent: colors.bannerDangerAccent,
        borderWidth: 0,
      };
  }
}

export function isCustomButtonVariant(value: unknown): value is CustomButtonVariant {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { kind?: unknown }).kind === "xds-button-variant" &&
    typeof (value as { name?: unknown }).name === "string" &&
    typeof (value as { appearance?: unknown }).appearance === "object" &&
    (value as { appearance?: unknown }).appearance !== null
  );
}

export function defineButtonVariant<Name extends string>(
  variant: Omit<CustomButtonVariant<Name>, "kind">,
): CustomButtonVariant<Name> {
  if (!CUSTOM_NAME.test(variant.name)) {
    throw new Error(
      `Invalid custom Button variant name "${variant.name}": expected lowercase letters, digits, and hyphens starting with a letter`,
    );
  }
  if (BUILT_IN_VARIANTS.has(variant.name)) {
    throw new Error(
      `Custom Button variant name "${variant.name}" collides with a built-in variant`,
    );
  }
  if (!BUILT_IN_VARIANTS.has(variant.base)) {
    throw new Error(
      `Custom Button variant "${variant.name}" has unknown base "${String(variant.base)}"`,
    );
  }
  return Object.freeze({
    ...variant,
    kind: "xds-button-variant" as const,
  });
}

export type ResolvedButtonAppearance = {
  background: string;
  pressedBackground: string;
  foreground: string;
  pressedForeground: string;
  borderColor: string | undefined;
  pressedBorderColor: string | undefined;
  borderWidth: number;
  shadow: ButtonShadowRef;
  pressedShadow: ButtonShadowRef;
  radius: number;
  selected: {
    background: string;
    pressedBackground: string;
    foreground: string;
    borderColor: string | undefined;
    shadow: ButtonShadowRef;
    fillIcon: boolean;
  } | null;
  disabledBackground: string;
  disabledForeground: string;
  disabledBorderColor: string | undefined;
  reserveBorderWhenSelectable: boolean;
};

function resolveColorRef(
  ref: ButtonColorRef,
  colors: Colors,
  scheme: "light" | "dark",
  contrast: Contrast,
): string | undefined {
  if (ref === "none") return undefined;
  if (ref === "transparent") return "transparent";
  if ("token" in ref) return colors[ref.token];
  if (contrast === "more") {
    return scheme === "dark" ? (ref.darkMore ?? ref.dark) : (ref.lightMore ?? ref.light);
  }
  return scheme === "dark" ? ref.dark : ref.light;
}

function resolveFill(
  ref: ButtonColorRef,
  colors: Colors,
  scheme: "light" | "dark",
  contrast: Contrast,
): string {
  return resolveColorRef(ref, colors, scheme, contrast) ?? "transparent";
}

function resolveRadius(ref: ButtonRadiusRef, theme: Theme, controlRadius: number, height: number) {
  const raw = ref === "inherit" ? controlRadius : theme.radius[ref];
  return Math.min(raw, height / 2);
}

function resolveBorderWidth(ref: ButtonBorderWidthRef, theme: Theme): number {
  if (ref === "none") return 0;
  return ref === "thick" ? theme.border.width.thick : theme.border.width.thin;
}

/** Resolves any built-in or custom Button variant against the active runtime theme. */
export function resolveButtonAppearance(
  variant: ButtonVariantStyle,
  fallback: ButtonVariant,
  colors: Colors,
  theme: Theme,
  scheme: "light" | "dark",
  contrast: Contrast,
  controlRadius: number,
  height: number,
): ResolvedButtonAppearance {
  if (isCustomButtonVariant(variant)) {
    const { appearance } = variant;
    const { pressed, selected, disabled } = appearance.states;
    const radius = resolveRadius(appearance.radius, theme, controlRadius, height);
    const borderWidth = resolveBorderWidth(appearance.borderWidth, theme);
    return {
      background: resolveFill(appearance.background, colors, scheme, contrast),
      pressedBackground: resolveFill(pressed.background, colors, scheme, contrast),
      foreground: resolveFill(appearance.foreground, colors, scheme, contrast),
      pressedForeground: resolveFill(pressed.foreground, colors, scheme, contrast),
      borderColor: resolveColorRef(appearance.borderColor, colors, scheme, contrast),
      pressedBorderColor: resolveColorRef(pressed.borderColor, colors, scheme, contrast),
      borderWidth,
      shadow: appearance.shadow,
      pressedShadow: pressed.shadow,
      radius,
      selected:
        selected === null
          ? null
          : {
              background: resolveFill(selected.background, colors, scheme, contrast),
              pressedBackground: resolveFill(selected.backgroundPressed, colors, scheme, contrast),
              foreground: resolveFill(selected.foreground, colors, scheme, contrast),
              borderColor: resolveColorRef(selected.borderColor, colors, scheme, contrast),
              shadow: selected.shadow,
              fillIcon: selected.fillIcon,
            },
      disabledBackground: resolveFill(disabled.background, colors, scheme, contrast),
      disabledForeground: resolveFill(disabled.foreground, colors, scheme, contrast),
      disabledBorderColor: resolveColorRef(disabled.borderColor, colors, scheme, contrast),
      reserveBorderWhenSelectable: appearance.reserveBorderWhenSelectable,
    };
  }

  const builtIn =
    typeof variant === "string" && BUILT_IN_VARIANTS.has(variant) ? variant : fallback;
  const radius = Math.min(controlRadius, height / 2);
  const selectedCommon = {
    background: colors.buttonSelectedBackground,
    pressedBackground: colors.buttonSelectedBackgroundPressed,
    foreground: colors.buttonSelectedText,
    borderColor: colors.buttonSelectedBorder,
    // Built-in secondary kept subtle shadow on RN when selected; ghost stays flat.
    shadow: (builtIn === "ghost" ? "none" : "subtle") as ButtonShadowRef,
    fillIcon: true,
  };

  switch (builtIn) {
    case "primary":
      return {
        background: colors.buttonPrimaryBackground,
        pressedBackground: colors.buttonPrimaryBackgroundPressed,
        foreground: colors.buttonPrimaryText,
        pressedForeground: colors.buttonPrimaryText,
        borderColor: undefined,
        pressedBorderColor: undefined,
        borderWidth: 0,
        shadow: "subtle",
        pressedShadow: "subtle",
        radius,
        selected: null,
        disabledBackground: colors.buttonDisabledBackground,
        disabledForeground: colors.buttonDisabledText,
        disabledBorderColor: undefined,
        reserveBorderWhenSelectable: false,
      };
    case "secondary":
      return {
        background: colors.buttonSecondaryBackground,
        pressedBackground: colors.buttonSecondaryBackgroundPressed,
        foreground: colors.buttonSecondaryText,
        pressedForeground: colors.buttonSecondaryText,
        borderColor: colors.buttonSecondaryBorder,
        pressedBorderColor: colors.buttonSecondaryBorder,
        borderWidth: theme.border.width.thin,
        shadow: "subtle",
        pressedShadow: "subtle",
        radius,
        selected: selectedCommon,
        disabledBackground: colors.buttonDisabledBackground,
        disabledForeground: colors.buttonDisabledText,
        disabledBorderColor: undefined,
        reserveBorderWhenSelectable: false,
      };
    case "ghost":
      return {
        background: "transparent",
        pressedBackground: colors.buttonGhostBackgroundPressed,
        foreground: colors.buttonGhostText,
        pressedForeground: colors.buttonGhostText,
        borderColor: undefined,
        pressedBorderColor: undefined,
        borderWidth: 0,
        shadow: "none",
        pressedShadow: "none",
        radius,
        selected: selectedCommon,
        disabledBackground: "transparent",
        disabledForeground: colors.buttonDisabledText,
        disabledBorderColor: undefined,
        reserveBorderWhenSelectable: true,
      };
    case "danger":
      return {
        background: colors.buttonDangerBackground,
        pressedBackground: colors.buttonDangerBackgroundPressed,
        foreground: colors.buttonDangerText,
        pressedForeground: colors.buttonDangerText,
        borderColor: undefined,
        pressedBorderColor: undefined,
        borderWidth: 0,
        shadow: "subtle",
        pressedShadow: "subtle",
        radius,
        selected: null,
        disabledBackground: colors.buttonDisabledBackground,
        disabledForeground: colors.buttonDisabledText,
        disabledBorderColor: undefined,
        reserveBorderWhenSelectable: false,
      };
  }
}

const BUILT_IN_TEXT_VARIANTS = new Set<string>([
  "display",
  "title",
  "heading",
  "body",
  "body-strong",
  "label",
  "detail",
  "footnote",
]);

export function isCustomTextVariant(value: unknown): value is CustomTextVariant {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { kind?: unknown }).kind === "xds-text-variant" &&
    typeof (value as { name?: unknown }).name === "string" &&
    typeof (value as { appearance?: unknown }).appearance === "object" &&
    (value as { appearance?: unknown }).appearance !== null
  );
}

export function defineTextVariant<Name extends string>(
  variant: Omit<CustomTextVariant<Name>, "kind">,
): CustomTextVariant<Name> {
  if (!/^[a-z][a-z0-9-]*$/.test(variant.name)) {
    throw new Error(
      `Invalid custom Text variant name "${variant.name}": expected lowercase letters, digits, and hyphens starting with a letter`,
    );
  }
  if (BUILT_IN_TEXT_VARIANTS.has(variant.name)) {
    throw new Error(`Custom Text variant name "${variant.name}" collides with a built-in variant`);
  }
  if (!BUILT_IN_TEXT_VARIANTS.has(variant.base)) {
    throw new Error(
      `Custom Text variant "${variant.name}" has unknown base "${String(variant.base)}"`,
    );
  }
  return Object.freeze({
    ...variant,
    kind: "xds-text-variant" as const,
  });
}

export type ResolvedTextAppearance = {
  readonly style: TextStyle;
  readonly color: string | undefined;
};

export function resolveTextAppearance(
  variant: CustomTextVariant,
  theme: Theme,
  colors: Colors,
  mode: "light" | "dark",
  contrast: Contrast,
  monoFamily?: string,
): ResolvedTextAppearance {
  const { appearance } = variant;
  const fontSize = theme.font.size[appearance.fontSize];
  const fontWeight = String(theme.font.weight[appearance.fontWeight]) as TextStyle["fontWeight"];
  const lineHeight = Math.round(fontSize * theme.font.lineHeight[appearance.lineHeight]);
  const fontFamily =
    appearance.fontFamily === "mono" ? (monoFamily ?? theme.font.family.mono[0]) : undefined;
  const color =
    appearance.color === "inherit"
      ? undefined
      : resolveColorRef(appearance.color, colors, mode, contrast);
  return {
    style: {
      fontSize,
      fontWeight,
      lineHeight,
      letterSpacing: appearance.letterSpacing,
      ...(fontFamily ? { fontFamily } : {}),
    },
    color,
  };
}

// ---------------------------------------------------------------- Card & Chip variants

export type CardVariant = "standard";

export type CardRadiusRef = "inherit" | "sm" | "md" | "lg" | "xl";

export type CardStateSpec = {
  readonly background: ButtonColorRef;
  readonly borderColor: ButtonColorRef;
  readonly shadow: ButtonShadowRef;
};

export type CardAppearanceSpec = {
  readonly background: ButtonColorRef;
  readonly borderColor: ButtonColorRef;
  readonly borderWidth: ButtonBorderWidthRef;
  readonly shadow: ButtonShadowRef;
  readonly radius: CardRadiusRef;
  readonly states: {
    readonly hover: CardStateSpec;
    readonly pressed: CardStateSpec;
    readonly selected: CardStateSpec;
  };
};

export type CustomCardVariant<Name extends string = string> = {
  readonly kind: "xds-card-variant";
  readonly name: Name;
  readonly base: CardVariant;
  readonly description?: string;
  readonly appearance: CardAppearanceSpec;
};

export type CardVariantStyle = CardVariant | CustomCardVariant;

const BUILT_IN_CARD_VARIANTS = new Set<string>(["standard"]);

export function isCustomCardVariant(value: unknown): value is CustomCardVariant {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { kind?: unknown }).kind === "xds-card-variant" &&
    typeof (value as { name?: unknown }).name === "string" &&
    typeof (value as { appearance?: unknown }).appearance === "object" &&
    (value as { appearance?: unknown }).appearance !== null
  );
}

export function defineCardVariant<Name extends string>(
  variant: Omit<CustomCardVariant<Name>, "kind">,
): CustomCardVariant<Name> {
  if (!CUSTOM_NAME.test(variant.name)) {
    throw new Error(
      `Invalid custom Card variant name "${variant.name}": expected lowercase letters, digits, and hyphens starting with a letter`,
    );
  }
  if (BUILT_IN_CARD_VARIANTS.has(variant.name)) {
    throw new Error(`Custom Card variant name "${variant.name}" collides with a built-in variant`);
  }
  if (!BUILT_IN_CARD_VARIANTS.has(variant.base)) {
    throw new Error(
      `Custom Card variant "${variant.name}" has unknown base "${String(variant.base)}"`,
    );
  }
  return Object.freeze({
    ...variant,
    kind: "xds-card-variant" as const,
  });
}

export type ResolvedCardAppearance = {
  readonly background: string;
  readonly pressedBackground: string;
  readonly selectedBackground: string;
  readonly borderColor: string;
  readonly pressedBorderColor: string;
  readonly selectedBorderColor: string;
  readonly borderWidth: number;
  readonly radius: number;
  readonly innerRadius: number;
  readonly shadow: ButtonShadowRef;
  readonly pressedShadow: ButtonShadowRef;
  readonly selectedShadow: ButtonShadowRef;
};

export function resolveCardAppearance(
  variant: CardVariantStyle,
  colors: Colors,
  theme: Theme,
  scheme: "light" | "dark",
  contrast: Contrast,
): ResolvedCardAppearance {
  if (isCustomCardVariant(variant)) {
    const { appearance } = variant;
    const radius =
      appearance.radius === "inherit" ? theme.radius.lg : theme.radius[appearance.radius];
    const borderWidth = resolveBorderWidth(appearance.borderWidth, theme);
    return {
      background: resolveFill(appearance.background, colors, scheme, contrast),
      pressedBackground: resolveFill(
        appearance.states.pressed.background,
        colors,
        scheme,
        contrast,
      ),
      selectedBackground: resolveFill(
        appearance.states.selected.background,
        colors,
        scheme,
        contrast,
      ),
      borderColor: resolveFill(appearance.borderColor, colors, scheme, contrast),
      pressedBorderColor: resolveFill(
        appearance.states.pressed.borderColor,
        colors,
        scheme,
        contrast,
      ),
      selectedBorderColor: resolveFill(
        appearance.states.selected.borderColor,
        colors,
        scheme,
        contrast,
      ),
      borderWidth,
      radius,
      innerRadius: Math.max(0, radius - borderWidth),
      shadow: appearance.shadow,
      pressedShadow: appearance.states.pressed.shadow,
      selectedShadow: appearance.states.selected.shadow,
    };
  }
  const radius = theme.radius.lg;
  const borderWidth = theme.border.width.thin;
  return {
    background: colors.backgroundSurface,
    pressedBackground: colors.cardBackgroundPressed,
    selectedBackground: colors.backgroundSurface,
    borderColor: colors.borderDefault,
    pressedBorderColor: colors.borderDefault,
    selectedBorderColor: colors.cardBorderSelected,
    borderWidth,
    radius,
    innerRadius: Math.max(0, radius - borderWidth),
    shadow: "subtle",
    pressedShadow: "subtle",
    selectedShadow: "subtle",
  };
}

export type ChipVariant = "standard";

export type ChipStateSpec = {
  readonly background: ButtonColorRef;
  readonly foreground: ButtonColorRef;
  readonly borderColor: ButtonColorRef;
};

export type ChipSelectedStateSpec = {
  readonly background: ButtonColorRef;
  readonly backgroundHover: ButtonColorRef;
  readonly backgroundPressed: ButtonColorRef;
  readonly foreground: ButtonColorRef;
  readonly borderColor: ButtonColorRef;
};

export type ChipDisabledStateSpec = {
  readonly background: ButtonColorRef;
  readonly foreground: ButtonColorRef;
  readonly borderColor: ButtonColorRef;
};

export type ChipAppearanceSpec = {
  readonly background: ButtonColorRef;
  readonly foreground: ButtonColorRef;
  readonly borderColor: ButtonColorRef;
  readonly borderWidth: ButtonBorderWidthRef;
  readonly radius: ButtonRadiusRef;
  readonly states: {
    readonly hover: ChipStateSpec;
    readonly pressed: ChipStateSpec;
    readonly selected: ChipSelectedStateSpec;
    readonly disabled: ChipDisabledStateSpec;
  };
};

export type CustomChipVariant<Name extends string = string> = {
  readonly kind: "xds-chip-variant";
  readonly name: Name;
  readonly base: ChipVariant;
  readonly description?: string;
  readonly appearance: ChipAppearanceSpec;
};

export type ChipVariantStyle = ChipVariant | CustomChipVariant;

const BUILT_IN_CHIP_VARIANTS = new Set<string>(["standard"]);

export function isCustomChipVariant(value: unknown): value is CustomChipVariant {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { kind?: unknown }).kind === "xds-chip-variant" &&
    typeof (value as { name?: unknown }).name === "string" &&
    typeof (value as { appearance?: unknown }).appearance === "object" &&
    (value as { appearance?: unknown }).appearance !== null
  );
}

export function defineChipVariant<Name extends string>(
  variant: Omit<CustomChipVariant<Name>, "kind">,
): CustomChipVariant<Name> {
  if (!CUSTOM_NAME.test(variant.name)) {
    throw new Error(
      `Invalid custom Chip variant name "${variant.name}": expected lowercase letters, digits, and hyphens starting with a letter`,
    );
  }
  if (BUILT_IN_CHIP_VARIANTS.has(variant.name)) {
    throw new Error(`Custom Chip variant name "${variant.name}" collides with a built-in variant`);
  }
  if (!BUILT_IN_CHIP_VARIANTS.has(variant.base)) {
    throw new Error(
      `Custom Chip variant "${variant.name}" has unknown base "${String(variant.base)}"`,
    );
  }
  return Object.freeze({
    ...variant,
    kind: "xds-chip-variant" as const,
  });
}

export type ResolvedChipAppearance = {
  readonly background: string;
  readonly pressedBackground: string;
  readonly foreground: string;
  readonly pressedForeground: string;
  readonly borderColor: string;
  readonly pressedBorderColor: string;
  readonly borderWidth: number;
  readonly radius: number;
  readonly selectedBackground: string;
  readonly selectedPressedBackground: string;
  readonly selectedForeground: string;
  readonly selectedBorderColor: string;
  readonly disabledBackground: string;
  readonly disabledForeground: string;
  readonly disabledBorderColor: string;
};

export function resolveChipAppearance(
  variant: ChipVariantStyle,
  colors: Colors,
  theme: Theme,
  scheme: "light" | "dark",
  contrast: Contrast,
): ResolvedChipAppearance {
  if (isCustomChipVariant(variant)) {
    const { appearance } = variant;
    const { pressed, selected, disabled } = appearance.states;
    const radius =
      appearance.radius === "inherit" ? theme.radius.full : theme.radius[appearance.radius];
    const borderWidth =
      appearance.borderWidth === "thick" ? theme.border.width.thick : theme.border.width.thin;
    return {
      background: resolveFill(appearance.background, colors, scheme, contrast),
      pressedBackground: resolveFill(pressed.background, colors, scheme, contrast),
      foreground: resolveFill(appearance.foreground, colors, scheme, contrast),
      pressedForeground: resolveFill(pressed.foreground, colors, scheme, contrast),
      borderColor: resolveFill(appearance.borderColor, colors, scheme, contrast),
      pressedBorderColor: resolveFill(pressed.borderColor, colors, scheme, contrast),
      borderWidth,
      radius,
      selectedBackground: resolveFill(selected.background, colors, scheme, contrast),
      selectedPressedBackground: resolveFill(selected.backgroundPressed, colors, scheme, contrast),
      selectedForeground: resolveFill(selected.foreground, colors, scheme, contrast),
      selectedBorderColor: resolveFill(selected.borderColor, colors, scheme, contrast),
      disabledBackground: resolveFill(disabled.background, colors, scheme, contrast),
      disabledForeground: resolveFill(disabled.foreground, colors, scheme, contrast),
      disabledBorderColor: resolveFill(disabled.borderColor, colors, scheme, contrast),
    };
  }
  return {
    background: colors.chipBackground,
    pressedBackground: colors.chipBackgroundPressed,
    foreground: colors.chipText,
    pressedForeground: colors.chipText,
    borderColor: "transparent",
    pressedBorderColor: "transparent",
    borderWidth: theme.border.width.thin,
    radius: theme.radius.full,
    selectedBackground: colors.chipSelectedBackground,
    selectedPressedBackground: colors.chipSelectedBackgroundPressed,
    selectedForeground: colors.chipSelectedText,
    selectedBorderColor: colors.chipSelectedBorder,
    disabledBackground: colors.chipDisabledBackground,
    disabledForeground: colors.chipDisabledText,
    disabledBorderColor: "transparent",
  };
}
