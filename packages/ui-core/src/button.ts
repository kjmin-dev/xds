import type { ColorName, IconGlyph } from "@acme/tokens";
import type { IconSize } from "./icon.ts";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ControlSize = "sm" | "md" | "lg";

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
 * by `xds export-variants --format web` or constructed with `defineButtonVariant()`.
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

/**
 * Validates and freezes a custom Button/IconButton variant definition at runtime. Prefer
 * generating descriptors with `xds export-variants` so contrast is checked across light, dark,
 * and more-contrast modes.
 */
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

function kebabColor(name: ColorName): string {
  return name.replaceAll(/([A-Z])/g, "-$1").toLowerCase();
}

function cssColorRef(ref: ButtonColorRef): string {
  if (ref === "transparent" || ref === "none") return "transparent";
  if ("token" in ref) return `var(--acme-color-${kebabColor(ref.token)})`;
  const fallback = ref.light === ref.dark ? ref.light : `light-dark(${ref.light}, ${ref.dark})`;
  return `var(--acme-ext-color-${ref.custom}, ${fallback})`;
}

function cssBorderWidthRef(ref: ButtonBorderWidthRef): string {
  if (ref === "none") return "0px";
  return `var(--acme-border-width-${ref})`;
}

function cssShadowRef(ref: ButtonShadowRef): string {
  if (ref === "none") return "none";
  return `var(--acme-shadow-${ref})`;
}

function cssRadiusRef(ref: ButtonRadiusRef): string {
  if (ref === "inherit") return "var(--acme-size-button-radius)";
  return `var(--acme-radius-${ref})`;
}

function resolveKnownVariant(
  variant: ButtonVariantStyle,
  fallback: ButtonVariant,
): ButtonVariantStyle {
  if (isCustomButtonVariant(variant)) return variant;
  if (typeof variant === "string" && BUILT_IN_VARIANTS.has(variant)) return variant;
  return fallback;
}

/** Button's props in every framework, short of its label and its press handler. */
export type ButtonBaseProps = {
  /**
   * `primary` is the one action a view is for; use it once per view. `secondary` is any other
   * action, `ghost` an action that should stay out of the way, `danger` one that destroys.
   * Also accepts a typed `CustomButtonVariant` descriptor exported by `xds export-variants`.
   */
  variant?: ButtonVariantStyle;
  size?: ControlSize;
  /** An icon in front of the label. */
  iconStart?: IconGlyph;
  /** An icon after the label. */
  iconEnd?: IconGlyph;
  /**
   * Makes the button a toggle: given at all, its state is reported to assistive technology.
   * While `true`, a `secondary` or a `ghost` button (or a custom variant with a selected state)
   * is drawn held down and its `iconStart` is filled. `primary` and `danger` keep their look
   * and only report the state.
   */
  selected?: boolean;
  disabled?: boolean;
  /**
   * Shows a spinner and ignores presses. The label stays, and the spinner stands where
   * `iconStart` was, so the button keeps its width.
   */
  loading?: boolean;
  fullWidth?: boolean;
  type?: "button" | "submit" | "reset";
  /** Names the button for assistive technology when it has no text, such as an icon button. */
  "aria-label"?: string;
};

/** IconButton's props in every framework, short of its press handler. */
export type IconButtonBaseProps = {
  icon: IconGlyph;
  /** The accessible name: there is no visible text. Say what pressing it does. */
  label: string;
  /** As Button's. Defaults to `ghost`, since an icon button usually stays out of the way. */
  variant?: ButtonVariantStyle;
  size?: ControlSize;
  /**
   * Makes the button a toggle: given at all, its state is reported to assistive technology.
   * While `true`, a `secondary` or a `ghost` button (or a custom variant with a selected state)
   * is drawn held down and its icon is filled.
   */
  selected?: boolean;
  disabled?: boolean;
  /** Shows a spinner in the icon's place and ignores presses. */
  loading?: boolean;
};

/**
 * The classes of a Button, or of an IconButton with `iconButton`. Part of the look comes from
 * attributes the button carries: `disabled`, `aria-pressed`, and `aria-disabled` with
 * `data-pending` while loading.
 */
export function buttonClass(options: {
  variant: ButtonVariantStyle;
  size: ControlSize;
  /** A Button with icons and no label: as wide as it is tall. */
  iconOnly?: boolean;
  iconButton?: boolean;
  fullWidth?: boolean;
}): string {
  const { size, iconOnly = false, iconButton = false, fullWidth = false } = options;
  const resolved = resolveKnownVariant(options.variant, iconButton ? "ghost" : "secondary");
  const variantClass = isCustomButtonVariant(resolved)
    ? "acme-button--custom"
    : `acme-button--${resolved}`;
  let classes = `acme-button ${variantClass} acme-button--${size}`;
  if (iconButton) classes += " acme-icon-button";
  else if (iconOnly) classes += " acme-button--icon-only";
  if (fullWidth) classes += " acme-button--full-width";
  return classes;
}

export type ButtonVariantAttributes = {
  "data-variant"?: string;
  "data-base-variant"?: ButtonVariant;
  "data-holdable"?: "";
  "data-reserve-border"?: "";
};

/** Data attributes carried by a custom variant so CSS pseudo-classes activate its states. */
export function buttonVariantAttributes(variant: ButtonVariantStyle): ButtonVariantAttributes {
  if (!isCustomButtonVariant(variant)) return {};
  const attrs: ButtonVariantAttributes = {
    "data-variant": variant.name,
    "data-base-variant": variant.base,
  };
  if (variant.appearance.states.selected !== null) {
    attrs["data-holdable"] = "";
  }
  if (variant.appearance.reserveBorderWhenSelectable) {
    attrs["data-reserve-border"] = "";
  }
  return attrs;
}

/**
 * Input CSS custom properties for a custom variant. Only sets `--button-rest-*`,
 * `--button-selected-*`, and `--button-disabled-*` input variables so `@layer components` rules
 * for `:hover`, `:active`, `[aria-pressed="true"]`, `:disabled`, and `:focus-visible` never
 * fight inline-style specificity. Returns `undefined` for built-in variants.
 */
export function buttonStyle(variant: ButtonVariantStyle): Record<string, string> | undefined {
  if (!isCustomButtonVariant(variant)) return undefined;
  const { appearance } = variant;
  const { hover, pressed, selected, disabled } = appearance.states;
  const vars: Record<string, string> = {
    "--button-rest-bg": cssColorRef(appearance.background),
    "--button-rest-bg-hover": cssColorRef(hover.background),
    "--button-rest-bg-pressed": cssColorRef(pressed.background),
    "--button-rest-fg": cssColorRef(appearance.foreground),
    "--button-rest-fg-hover": cssColorRef(hover.foreground),
    "--button-rest-fg-pressed": cssColorRef(pressed.foreground),
    "--button-rest-border-color": cssColorRef(appearance.borderColor),
    "--button-rest-border-color-hover": cssColorRef(hover.borderColor),
    "--button-rest-border-color-pressed": cssColorRef(pressed.borderColor),
    "--button-rest-border-width": cssBorderWidthRef(appearance.borderWidth),
    "--button-rest-shadow": cssShadowRef(appearance.shadow),
    "--button-rest-shadow-hover": cssShadowRef(hover.shadow),
    "--button-rest-shadow-pressed": cssShadowRef(pressed.shadow),
    "--button-rest-radius": cssRadiusRef(appearance.radius),
    "--button-disabled-bg": cssColorRef(disabled.background),
    "--button-disabled-fg": cssColorRef(disabled.foreground),
    "--button-disabled-border-color": cssColorRef(disabled.borderColor),
  };
  if (selected !== null) {
    vars["--button-selected-bg"] = cssColorRef(selected.background);
    vars["--button-selected-bg-hover"] = cssColorRef(selected.backgroundHover);
    vars["--button-selected-bg-pressed"] = cssColorRef(selected.backgroundPressed);
    vars["--button-selected-fg"] = cssColorRef(selected.foreground);
    vars["--button-selected-border-color"] = cssColorRef(selected.borderColor);
    vars["--button-selected-shadow"] = cssShadowRef(selected.shadow);
  }
  return vars;
}

/** Joins custom-variant CSS variables ahead of an app's string `style` prop (used by Svelte). */
export function buttonStyleString(
  variant: ButtonVariantStyle,
  appStyle?: string,
): string | undefined {
  const vars = buttonStyle(variant);
  if (!vars) return appStyle;
  const own = Object.entries(vars)
    .map(([key, value]) => `${key}:${value}`)
    .join(";");
  return appStyle ? `${own};${appStyle}` : own;
}

/**
 * Only variants with a selected look (built-in `secondary` and `ghost`, or custom variants with a
 * non-null `states.selected` and `fillIcon !== false`) draw a held state and filled icon while
 * selected and enabled.
 */
export function isHeld(options: {
  variant: ButtonVariantStyle;
  selected?: boolean | undefined;
  disabled?: boolean | undefined;
}): boolean {
  const { variant, selected, disabled } = options;
  if (selected !== true || disabled) return false;
  if (isCustomButtonVariant(variant)) {
    return (
      variant.appearance.states.selected !== null && variant.appearance.states.selected.fillIcon
    );
  }
  return variant === "secondary" || variant === "ghost";
}

/**
 * The icons of a Button. A large button has larger text, so its icons are a step larger too.
 * The box is what a spinner is centered in while it stands in for an icon.
 */
export const BUTTON_ICON = {
  sm: { size: "sm", box: "inline-flex shrink-0 items-center justify-center size-acme-icon-sm" },
  md: { size: "sm", box: "inline-flex shrink-0 items-center justify-center size-acme-icon-sm" },
  lg: { size: "md", box: "inline-flex shrink-0 items-center justify-center size-acme-icon-md" },
} as const satisfies Record<ControlSize, { size: IconSize; box: string }>;

/** The box a spinner is centered in while it stands in for an IconButton's icon. */
export const ICON_BUTTON_BOX = {
  sm: "inline-flex shrink-0 items-center justify-center size-acme-icon-sm",
  md: "inline-flex shrink-0 items-center justify-center size-acme-icon-md",
  lg: "inline-flex shrink-0 items-center justify-center size-acme-icon-lg",
} as const satisfies Record<ControlSize, string>;
