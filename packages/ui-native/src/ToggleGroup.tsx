import { memo, useCallback } from "react";
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { useDefaults } from "./defaults.ts";
import { Icon, type IconGlyph, type IconSize } from "./Icon.tsx";
import { useLatest } from "./motion.ts";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import {
  controlHeight,
  type ControlSize,
  themed,
  useColors,
  useControl,
  useTheme,
} from "./theme.ts";
import { nextToggleValues, normalizeToggleValues } from "./toggleGroupValues.ts";

export type ToggleGroupOption<Value extends string = string> = {
  value: Value;
  /** Visible label, and accessible name when `iconOnly` is true. */
  label: string;
  /** Optional icon drawn before the label, or alone when `iconOnly` is true. */
  icon?: IconGlyph;
  /** Draws only `icon` while keeping `label` as the button's accessible name. */
  iconOnly?: boolean;
  disabled?: boolean;
};

export type ToggleGroupProps<Value extends string = string> = {
  /** Names the toggle group for assistive technology. */
  label: string;
  options: readonly ToggleGroupOption<Value>[];
  /** Currently active item values. */
  values: readonly Value[];
  /** Called with the active values, ordered to follow `options`, whenever an item toggles. */
  onValuesChange?: (values: Value[]) => void;
  /** Allows more than one item to be active at once. Defaults to false (at most one). */
  multiple?: boolean;
  /** Control height (`sm`, `md`, `lg`). Takes `Defaults` when unset. */
  size?: ControlSize;
  disabled?: boolean;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

const ICON_SIZE: Record<ControlSize, IconSize> = { sm: "sm", md: "sm", lg: "md" };

/**
 * A joined group of related toggle buttons for formatting toolbars and view toggles. Unlike
 * SegmentedControl, ToggleGroup supports deselecting all items, multiple active choices,
 * optional icons, and per-item disabled states.
 */
export function ToggleGroup<Value extends string = string>({
  label,
  options,
  values,
  onValuesChange,
  multiple = false,
  size: givenSize,
  disabled = false,
  style,
}: ToggleGroupProps<Value>) {
  const defaults = useDefaults("ToggleGroup");
  const size = givenSize ?? defaults.size ?? "md";
  const styles = useStyles();
  const active = normalizeToggleValues(options, values, multiple);

  // One stable callback for every button, so toggling re-renders only the buttons whose state changed.
  const latestRef = useLatest({ options, active, multiple, disabled, onValuesChange });
  const toggleAt = useCallback(
    (index: number) => {
      const current = latestRef.current;
      if (current.disabled) return;
      const option = current.options[index];
      if (!option || option.disabled) return;
      const next = nextToggleValues(
        current.options,
        current.active,
        option.value,
        current.multiple,
      );
      current.onValuesChange?.(next);
    },
    [latestRef],
  );

  return (
    <View role="group" aria-label={label} aria-disabled={disabled} style={[styles.group, style]}>
      {options.map((option, index) => {
        const iconOnly = Boolean(option.iconOnly && option.icon);
        return (
          <ToggleGroupButton
            key={option.value}
            index={index}
            label={option.label}
            icon={option.icon}
            iconOnly={iconOnly}
            selected={active.includes(option.value)}
            disabled={disabled || option.disabled === true}
            size={size}
            first={index === 0}
            last={index === options.length - 1}
            onPress={toggleAt}
          />
        );
      })}
    </View>
  );
}

type ToggleGroupButtonProps = {
  index: number;
  label: string;
  icon: IconGlyph | undefined;
  iconOnly: boolean;
  selected: boolean;
  disabled: boolean;
  size: ControlSize;
  first: boolean;
  last: boolean;
  onPress: (index: number) => void;
};

const ToggleGroupButton = memo(
  ({
    index,
    label,
    icon,
    iconOnly,
    selected,
    disabled,
    size,
    first,
    last,
    onPress,
  }: ToggleGroupButtonProps) => {
    const styles = useStyles();
    const { border, radius, space } = useTheme();
    const control = useControl();
    const colors = useColors();

    const showIconOnly = Boolean(iconOnly && icon);
    const height = controlHeight(control, size);
    // Keep vertical reach at least targetMin without horizontal hitSlop overlapping neighbors.
    const verticalSlop = Math.max(0, (control.targetMin - height) / 2);
    const horizontalPadding = showIconOnly
      ? space[2]
      : { sm: space[3], md: space[4], lg: space[5] }[size];

    const background = disabled
      ? colors.buttonDisabledBackground
      : selected
        ? colors.buttonSelectedBackground
        : colors.buttonSecondaryBackground;
    const pressedBackground = selected
      ? colors.buttonSelectedBackgroundPressed
      : colors.buttonSecondaryBackgroundPressed;
    const borderColor = disabled
      ? colors.buttonSecondaryBorder
      : selected
        ? colors.buttonSelectedBorder
        : colors.buttonSecondaryBorder;
    const foreground = disabled
      ? colors.buttonDisabledText
      : selected
        ? colors.buttonSelectedText
        : colors.buttonSecondaryText;

    return (
      <Pressable
        role="button"
        aria-label={label}
        aria-selected={selected}
        aria-disabled={disabled}
        disabled={disabled}
        hitSlop={verticalSlop > 0 ? { top: verticalSlop, bottom: verticalSlop } : undefined}
        onPress={() => onPress(index)}
        style={({ pressed }) => [
          styles.item,
          {
            height,
            minWidth: Math.max(height, control.targetMin),
            paddingHorizontal: horizontalPadding,
            backgroundColor: pressed ? pressedBackground : background,
            borderWidth: border.width.thin,
            borderColor,
            marginStart: first ? 0 : -border.width.thin,
            borderTopStartRadius: first ? radius.md : 0,
            borderBottomStartRadius: first ? radius.md : 0,
            borderTopEndRadius: last ? radius.md : 0,
            borderBottomEndRadius: last ? radius.md : 0,
            // Lift selected items so their accent outline sits cleanly above adjacent borders.
            zIndex: selected && !disabled ? 1 : 0,
          },
        ]}
      >
        {icon && <Icon icon={icon} size={ICON_SIZE[size]} color={foreground} />}
        {!showIconOnly && (
          <Text
            variant={size === "lg" ? "body-strong" : "label"}
            tone="inherit"
            numberOfLines={1}
            style={{ color: foreground }}
          >
            {label}
          </Text>
        )}
      </Pressable>
    );
  },
);

const useStyles = themed(({ space }) =>
  StyleSheet.create({
    group: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
    },
    item: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: space[2],
    },
  }),
);
