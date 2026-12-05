import type { ColorName, Theme } from "@acme/tokens";
import type { Colors, Contrast } from "./theme.ts";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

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
const CUSTOM_NAME = /^[a-z][a-z0-9-]*$/;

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
