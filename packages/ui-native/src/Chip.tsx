import { check } from "@acme/tokens/icons";
import { Pressable, type StyleProp, StyleSheet, Text, type ViewStyle } from "react-native";
import {
  type ChipVariantStyle,
  isCustomChipVariant,
  resolveChipAppearance,
} from "./button-variants.ts";
import { useDefaults } from "./defaults.ts";
import { Icon, type IconGlyph } from "./Icon.tsx";
import { themed, useColors, useContrast, useControl, useScheme, useTheme } from "./theme.ts";

export {
  type ChipAppearanceSpec,
  type ChipDisabledStateSpec,
  type ChipSelectedStateSpec,
  type ChipStateSpec,
  type ChipVariant,
  type ChipVariantStyle,
  type CustomChipVariant,
  defineChipVariant,
  isCustomChipVariant,
} from "./button-variants.ts";

export type ChipProps = {
  /** The chip's visual style. Defaults to `"standard"` or the closest `Defaults`. */
  variant?: ChipVariantStyle;
  label: string;
  /** Whether the chip's filter is on. The chip holds no state: the app decides. */
  selected?: boolean;
  onPress?: () => void;
  /** An icon before the label. A check mark takes its place while the chip is selected. */
  iconStart?: IconGlyph;
  disabled?: boolean;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

/**
 * A choice that filters what is shown. Unlike a Badge it is pressed. A selected chip is
 * outlined and carries a check mark, so the state does not depend on the tint. Several chips
 * go in a ChipBar.
 */
export function Chip({
  variant,
  label,
  selected = false,
  onPress,
  iconStart,
  disabled = false,
  style,
}: ChipProps) {
  const defaults = useDefaults("Chip");
  const styles = useStyles();
  const theme = useTheme();
  const { typography } = theme;
  const control = useControl();
  // The chip is lower than the smallest target, so its press area reaches above and below it.
  const slop = Math.max(0, (control.targetMin - control.chip) / 2);
  const colors = useColors();
  const scheme = useScheme();
  const contrast = useContrast();
  const effectiveVariant = variant ?? defaults.variant ?? "standard";
  const resolved = isCustomChipVariant(effectiveVariant)
    ? resolveChipAppearance(effectiveVariant, colors, theme, scheme, contrast)
    : undefined;
  const fill = disabled
    ? (resolved?.disabledBackground ?? colors.chipDisabledBackground)
    : selected
      ? (resolved?.selectedBackground ?? colors.chipSelectedBackground)
      : (resolved?.background ?? colors.chipBackground);
  const pressedFill = selected
    ? (resolved?.selectedPressedBackground ?? colors.chipSelectedBackgroundPressed)
    : (resolved?.pressedBackground ?? colors.chipBackgroundPressed);
  const text = disabled
    ? (resolved?.disabledForeground ?? colors.chipDisabledText)
    : selected
      ? (resolved?.selectedForeground ?? colors.chipSelectedText)
      : (resolved?.foreground ?? colors.chipText);
  const borderColor = disabled
    ? (resolved?.disabledBorderColor ?? "transparent")
    : selected
      ? (resolved?.selectedBorderColor ?? colors.chipSelectedBorder)
      : (resolved?.borderColor ?? "transparent");
  const pressedBorderColor = selected
    ? (resolved?.selectedBorderColor ?? colors.chipSelectedBorder)
    : (resolved?.pressedBorderColor ?? "transparent");
  const icon = selected ? check : iconStart;
  return (
    <Pressable
      role="button"
      aria-selected={selected}
      aria-disabled={disabled}
      disabled={disabled}
      hitSlop={{ top: slop, bottom: slop }}
      {...(onPress ? { onPress } : {})}
      style={({ pressed }) => [
        styles.chip,
        resolved
          ? {
              borderWidth: resolved.borderWidth,
              borderRadius: resolved.radius,
            }
          : undefined,
        {
          backgroundColor: pressed ? pressedFill : fill,
          borderColor: pressed ? pressedBorderColor : borderColor,
        },
        style,
      ]}
    >
      {icon && <Icon icon={icon} size="sm" color={text} />}
      <Text numberOfLines={1} style={[typography.label, { color: text }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const useStyles = themed(({ border, radius, space, size }) => {
  const control = size.touch;
  return StyleSheet.create({
    chip: {
      flexDirection: "row",
      alignItems: "center",
      gap: space["1_5"],
      height: control.chip,
      // Present on every chip, and transparent until selected, so selecting does not resize it.
      // The padding gives up the room the outline takes.
      borderWidth: border.width.thin,
      paddingHorizontal: space[3] - border.width.thin,
      borderRadius: radius.full,
    },
  });
});
