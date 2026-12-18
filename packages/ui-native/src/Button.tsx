import { useContext } from "react";
import {
  ActivityIndicator,
  Animated,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import {
  type ButtonShadowRef,
  type ButtonVariant,
  type ButtonVariantStyle,
  resolveButtonAppearance,
} from "./button-variants.ts";
import { useDefaults } from "./defaults.ts";
import { Icon, type IconGlyph, type IconSize } from "./Icon.tsx";
import { spring, useAnimated, useReducedMotion } from "./motion.ts";
import {
  type Colors,
  controlHeight,
  type ControlSize,
  MenuOpen,
  themed,
  useControl,
  useMenuLongPress,
  useThemeAppearance,
} from "./theme.ts";

export {
  type ButtonAppearanceSpec,
  type ButtonBorderWidthRef,
  type ButtonColorRef,
  type ButtonDisabledStateSpec,
  type ButtonRadiusRef,
  type ButtonSelectedStateSpec,
  type ButtonShadowRef,
  type ButtonStateSpec,
  type ButtonVariant,
  type ButtonVariantStyle,
  type CustomButtonVariant,
  defineButtonVariant,
  isCustomButtonVariant,
} from "./button-variants.ts";

type Look = { background: string; pressed: string; text: string };

/** The colors of a variant. IconButton draws with the same ones. */
export function look(colors: Colors, variant: ButtonVariant): Look {
  switch (variant) {
    case "primary":
      return {
        background: colors.buttonPrimaryBackground,
        pressed: colors.buttonPrimaryBackgroundPressed,
        text: colors.buttonPrimaryText,
      };
    case "secondary":
      return {
        background: colors.buttonSecondaryBackground,
        pressed: colors.buttonSecondaryBackgroundPressed,
        text: colors.buttonSecondaryText,
      };
    case "ghost":
      return {
        background: "transparent",
        pressed: colors.buttonGhostBackgroundPressed,
        text: colors.buttonGhostText,
      };
    case "danger":
      return {
        background: colors.buttonDangerBackground,
        pressed: colors.buttonDangerBackgroundPressed,
        text: colors.buttonDangerText,
      };
  }
}

const ICON: Record<ControlSize, IconSize> = { sm: "sm", md: "sm", lg: "md" };

export type ButtonProps = {
  /**
   * `primary` is the one action a screen is for; use it once per screen. `secondary` is any
   * other action, `ghost` an action that should stay out of the way, `danger` one that destroys.
   * Also accepts a typed `CustomButtonVariant` exported by `xds export-variants`.
   */
  variant?: ButtonVariantStyle;
  size?: ControlSize;
  disabled?: boolean;
  /**
   * Shows a spinner and ignores presses. The label stays and the spinner stands where
   * `iconStart` was, so the button keeps its width.
   */
  loading?: boolean;
  /**
   * Stretches to the width of its container, whatever the container's alignment. Without it the
   * button follows the container: as wide as its label in a row, as wide as the column in a
   * column that does not align its items.
   */
  fullWidth?: boolean;
  /** An icon before the label. */
  iconStart?: IconGlyph;
  /** An icon after the label. */
  iconEnd?: IconGlyph;
  /**
   * Makes the button a toggle that says whether it is on. A `secondary` or `ghost` button that
   * is on is tinted and outlined, and its `iconStart` is filled; `primary` and `danger` keep
   * their look and only report the state. Leave it out for a button that is not a toggle.
   */
  selected?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
} & (
  | {
      /** The visible label. It is also what a screen reader says. */
      label: string;
      accessibilityLabel?: never;
    }
  | {
      label?: never;
      /** Names a button that holds only an icon, in place of the label it does not show. */
      accessibilityLabel: string;
    }
);

export function Button({
  variant: givenVariant,
  size: givenSize,
  disabled = false,
  loading = false,
  fullWidth = false,
  iconStart,
  iconEnd,
  selected,
  onPress,
  label,
  accessibilityLabel,
  style,
}: ButtonProps) {
  const defaults = useDefaults("Button");
  const variant = givenVariant ?? defaults.variant ?? "secondary";
  const size = givenSize ?? defaults.size ?? "md";

  const styles = useStyles();
  const { theme, scheme, contrast, colors } = useThemeAppearance();
  const { border, motion, space, typography } = theme;
  const control = useControl();
  const reduced = useReducedMotion();
  const menuLongPress = useMenuLongPress();
  const menuOpen = useContext(MenuOpen);
  // A press shrinks the button a little, on a spring: feedback that does not depend on color.
  const scale = useAnimated(1);
  const animateScale = (toValue: number) => {
    if (reduced) {
      scale.setValue(toValue);
      return;
    }
    Animated.spring(scale, { toValue, ...spring(motion.spring.fast) }).start();
  };
  const height = controlHeight(control, size);
  // A small button still reacts to a press anywhere in the minimum target around it.
  const slop = Math.max(0, (control.targetMin - height) / 2);

  const resolved = resolveButtonAppearance(
    variant,
    "secondary",
    colors,
    theme,
    scheme,
    contrast,
    control.buttonRadius,
    height,
  );
  const selectedSpec = resolved.selected;
  const on = selected === true && !disabled && selectedSpec !== null;
  const fillIcon = on && selectedSpec.fillIcon;

  const baseBackground = on ? selectedSpec.background : resolved.background;
  const pressedBackground = on ? selectedSpec.pressedBackground : resolved.pressedBackground;
  const baseForeground = on ? selectedSpec.foreground : resolved.foreground;
  const labelColor = disabled ? resolved.disabledForeground : baseForeground;
  const fill = disabled ? resolved.disabledBackground : baseBackground;

  const outline = disabled
    ? resolved.disabledBorderColor
    : on
      ? selectedSpec.borderColor
      : resolved.borderColor;
  const outlineWidth =
    outline === undefined ? 0 : resolved.borderWidth > 0 ? resolved.borderWidth : border.width.thin;

  // A variant with no rest outline gives up padding when selected so its width does not jump.
  const sidePadding = { sm: space[3], md: space[4], lg: space[6] }[size];
  const padding =
    sidePadding -
    (outline !== undefined && resolved.reserveBorderWhenSelectable ? outlineWidth : 0);

  const shadowRef: ButtonShadowRef = disabled ? "none" : on ? selectedSpec.shadow : resolved.shadow;
  const shadowStyle =
    shadowRef === "subtle"
      ? styles.shadowSubtle
      : shadowRef === "raised"
        ? styles.shadowRaised
        : shadowRef === "overlay"
          ? styles.shadowOverlay
          : undefined;

  return (
    <Animated.View style={[fullWidth && styles.fullWidth, style, { transform: [{ scale }] }]}>
      <Pressable
        role="button"
        {...(accessibilityLabel ? { "aria-label": accessibilityLabel } : {})}
        aria-disabled={disabled || loading}
        aria-busy={loading}
        {...(selected === undefined ? {} : { "aria-selected": selected })}
        {...(menuOpen === undefined ? {} : { "aria-expanded": menuOpen })}
        disabled={disabled || loading}
        hitSlop={slop}
        {...menuLongPress}
        onPressIn={() => animateScale(motion.pressScale)}
        onPressOut={() => animateScale(1)}
        {...(onPress ? { onPress } : {})}
        style={(state) => [
          styles.button,
          {
            height,
            minWidth: Math.max(height, control.targetMin),
            paddingHorizontal: padding,
            borderRadius: resolved.radius,
            backgroundColor: state.pressed ? pressedBackground : fill,
          },
          shadowStyle,
          outline !== undefined && { borderWidth: outlineWidth, borderColor: outline },
        ]}
      >
        {loading ? (
          iconStart ? (
            // The platform's small spinner is a little wider than a small icon. Centered in
            // the icon's room it spills into the gap, and the label does not move.
            <View
              style={[styles.spinner, { width: size === "lg" ? control.iconMd : control.iconSm }]}
            >
              <ActivityIndicator size="small" color={labelColor} />
            </View>
          ) : (
            <ActivityIndicator size="small" color={labelColor} />
          )
        ) : (
          iconStart && (
            <Icon icon={iconStart} size={ICON[size]} color={labelColor} filled={fillIcon} />
          )
        )}
        {label !== undefined && (
          <Text
            numberOfLines={1}
            style={[
              size === "lg" ? typography.bodyStrong : typography.label,
              { color: labelColor },
            ]}
          >
            {label}
          </Text>
        )}
        {iconEnd && <Icon icon={iconEnd} size={ICON[size]} color={labelColor} />}
      </Pressable>
    </Animated.View>
  );
}

const useStyles = themed(({ shadow, space }) =>
  StyleSheet.create({
    button: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: space[2],
    },
    spinner: {
      alignItems: "center",
    },
    shadowSubtle: {
      // The token color carries the alpha.
      shadowColor: shadow.subtle.color,
      shadowOffset: { width: shadow.subtle.offsetX, height: shadow.subtle.offsetY },
      shadowRadius: shadow.subtle.blur,
      shadowOpacity: 1,
    },
    shadowRaised: {
      shadowColor: shadow.raised.color,
      shadowOffset: { width: shadow.raised.offsetX, height: shadow.raised.offsetY },
      shadowRadius: shadow.raised.blur,
      shadowOpacity: 1,
    },
    shadowOverlay: {
      shadowColor: shadow.overlay.color,
      shadowOffset: { width: shadow.overlay.offsetX, height: shadow.overlay.offsetY },
      shadowRadius: shadow.overlay.blur,
      shadowOpacity: 1,
    },
    fullWidth: { alignSelf: "stretch" },
  }),
);
