import { useContext } from "react";
import {
  ActivityIndicator,
  Animated,
  Pressable,
  type StyleProp,
  StyleSheet,
  type ViewStyle,
} from "react-native";
import {
  type ButtonShadowRef,
  type ButtonVariantStyle,
  resolveButtonAppearance,
} from "./button-variants.ts";
import { useDefaults } from "./defaults.ts";
import { Icon, type IconGlyph } from "./Icon.tsx";
import { spring, useAnimated, useReducedMotion } from "./motion.ts";
import {
  controlHeight,
  type ControlSize,
  MenuOpen,
  themed,
  useControl,
  useMenuLongPress,
  useThemeAppearance,
} from "./theme.ts";

export type IconButtonProps = {
  icon: IconGlyph;
  /** What a screen reader says: the button shows no text, so this is its only name. */
  label: string;
  /** As Button's. An icon alone is quiet by default, so it starts as `ghost`. */
  variant?: ButtonVariantStyle;
  size?: ControlSize;
  /**
   * Makes the button a toggle that says whether it is on. A `secondary` or `ghost` button that
   * is on is tinted and outlined, and its icon is filled; `primary` and `danger` keep their look
   * and only report the state. Leave it out for a button that is not a toggle.
   */
  selected?: boolean;
  disabled?: boolean;
  /** Shows a spinner where the icon was and ignores presses. */
  loading?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

/**
 * A button that holds only an icon: a square as tall as a Button of its size, with Button's
 * colors, corner and press feedback.
 */
export function IconButton({
  icon,
  label,
  variant: givenVariant,
  size: givenSize,
  selected,
  disabled = false,
  loading = false,
  onPress,
  style,
}: IconButtonProps) {
  const defaults = useDefaults("IconButton");
  const variant = givenVariant ?? defaults.variant ?? "ghost";
  const size = givenSize ?? defaults.size ?? "md";

  const styles = useStyles();
  const { theme, scheme, contrast, colors } = useThemeAppearance();
  const { border, motion } = theme;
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
  const side = controlHeight(control, size);
  // A small button still reacts to a press anywhere in the minimum target around it.
  const slop = Math.max(0, (control.targetMin - side) / 2);

  const resolved = resolveButtonAppearance(
    variant,
    "ghost",
    colors,
    theme,
    scheme,
    contrast,
    control.buttonRadius,
    side,
  );
  const selectedSpec = resolved.selected;
  const on = selected === true && !disabled && selectedSpec !== null;
  const fillIcon = on && selectedSpec.fillIcon;

  const baseBackground = on ? selectedSpec.background : resolved.background;
  const pressedBackground = on ? selectedSpec.pressedBackground : resolved.pressedBackground;
  const baseForeground = on ? selectedSpec.foreground : resolved.foreground;
  const iconColor = disabled ? resolved.disabledForeground : baseForeground;
  const fill = disabled ? resolved.disabledBackground : baseBackground;

  const outline = disabled
    ? resolved.disabledBorderColor
    : on
      ? selectedSpec.borderColor
      : resolved.borderColor;
  const outlineWidth =
    outline === undefined ? 0 : resolved.borderWidth > 0 ? resolved.borderWidth : border.width.thin;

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
    <Animated.View style={[style, { transform: [{ scale }] }]}>
      <Pressable
        role="button"
        aria-label={label}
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
            width: side,
            height: side,
            borderRadius: resolved.radius,
            backgroundColor: state.pressed ? pressedBackground : fill,
          },
          shadowStyle,
          outline !== undefined && { borderWidth: outlineWidth, borderColor: outline },
        ]}
      >
        {loading ? (
          <ActivityIndicator size="small" color={iconColor} />
        ) : (
          <Icon icon={icon} size={size} color={iconColor} filled={fillIcon} />
        )}
      </Pressable>
    </Animated.View>
  );
}

const useStyles = themed(({ shadow }) =>
  StyleSheet.create({
    button: {
      alignItems: "center",
      justifyContent: "center",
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
  }),
);
