import { memo, useCallback } from "react";
import {
  type AccessibilityActionEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { triggerHaptic, useLatest } from "./motion.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type WheelOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

export type WheelPickerProps = {
  /** Visible label and accessible name for the picker wheel. */
  label: string;
  /** Selectable options shown in the drum. */
  options: readonly WheelOption[];
  /** Currently selected option value. */
  value: string;
  /** Disables scrolling and selection when true. */
  disabled?: boolean;
  /** Called with the newly selected option value. */
  onChange?: (value: string) => void;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

const ITEM_HEIGHT = 40;
const VISIBLE_ROWS = 5;
const PAD_ROWS = Math.floor(VISIBLE_ROWS / 2);
const WHEEL_HEIGHT = ITEM_HEIGHT * VISIBLE_ROWS;

type WheelItemRowProps = {
  option: WheelOption;
  index: number;
  selected: boolean;
  disabled: boolean;
  onSelect: (index: number) => void;
};

function WheelItemRowImpl({ option, index, selected, disabled, onSelect }: WheelItemRowProps) {
  const styles = useStyles();
  const colors = useColors();
  const rowDisabled = disabled || option.disabled === true;

  return (
    <Pressable
      role="button"
      aria-label={option.label}
      aria-selected={selected}
      aria-disabled={rowDisabled}
      disabled={rowDisabled}
      onPress={() => onSelect(index)}
      style={styles.row}
    >
      <Text
        variant={selected ? "label" : "body"}
        tone="inherit"
        numberOfLines={1}
        style={{
          color: rowDisabled
            ? colors.textDisabled
            : selected
              ? colors.textPrimary
              : colors.textSecondary,
        }}
      >
        {option.label}
      </Text>
    </Pressable>
  );
}

const WheelItemRow = memo(WheelItemRowImpl);

/**
 * Scroll-snapping vertical wheel drum for choosing a single value on touch devices.
 */
export function WheelPicker({
  label,
  options,
  value,
  disabled = false,
  onChange,
  style,
}: WheelPickerProps) {
  const styles = useStyles();
  const colors = useColors();

  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const currentOption = options[selectedIndex];

  const latestRef = useLatest({ options, value, disabled, onChange });

  const selectAt = useCallback(
    (index: number) => {
      const {
        options: currentOptions,
        value: currentValue,
        disabled: isDisabled,
        onChange: notify,
      } = latestRef.current;
      if (isDisabled) return;
      const option = currentOptions[index];
      if (!option || option.disabled || option.value === currentValue) return;
      triggerHaptic("selection");
      notify?.(option.value);
    },
    [latestRef],
  );

  const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetY = event.nativeEvent.contentOffset.y;
    const snapped = Math.max(0, Math.min(options.length - 1, Math.round(offsetY / ITEM_HEIGHT)));
    selectAt(snapped);
  };

  const handleAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (disabled) return;
    if (event.nativeEvent.actionName === "increment") {
      selectAt(Math.min(options.length - 1, selectedIndex + 1));
    } else if (event.nativeEvent.actionName === "decrement") {
      selectAt(Math.max(0, selectedIndex - 1));
    }
  };

  return (
    <View style={[styles.root, style]}>
      <Text variant="label" tone={disabled ? "secondary" : "primary"}>
        {label}
      </Text>
      <View
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: currentOption?.label ?? value }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={handleAccessibilityAction}
        style={[
          styles.wheel,
          {
            backgroundColor: disabled ? colors.backgroundDisabled : colors.fieldBackground,
            borderColor: colors.borderDefault,
          },
        ]}
      >
        <View
          pointerEvents="none"
          style={[
            styles.highlight,
            {
              backgroundColor: colors.backgroundSurface,
              borderTopColor: colors.borderDefault,
              borderBottomColor: colors.borderDefault,
            },
          ]}
        />
        <ScrollView
          nestedScrollEnabled
          scrollEnabled={!disabled}
          showsVerticalScrollIndicator={false}
          snapToInterval={ITEM_HEIGHT}
          decelerationRate="fast"
          contentOffset={{ x: 0, y: selectedIndex * ITEM_HEIGHT }}
          contentContainerStyle={styles.listContent}
          onMomentumScrollEnd={handleScrollEnd}
        >
          {options.map((option, index) => (
            <WheelItemRow
              key={option.value}
              option={option}
              index={index}
              selected={option.value === value}
              disabled={disabled}
              onSelect={selectAt}
            />
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

const useStyles = themed(({ border, radius, space }) =>
  StyleSheet.create({
    root: {
      width: "100%",
      gap: space[1],
    },
    wheel: {
      height: WHEEL_HEIGHT,
      borderWidth: border.width.thin,
      borderRadius: radius.md,
      overflow: "hidden",
      position: "relative",
    },
    highlight: {
      position: "absolute",
      start: 0,
      end: 0,
      top: ITEM_HEIGHT * PAD_ROWS,
      height: ITEM_HEIGHT,
      borderTopWidth: border.width.thin,
      borderBottomWidth: border.width.thin,
    },
    listContent: {
      paddingVertical: ITEM_HEIGHT * PAD_ROWS,
    },
    row: {
      height: ITEM_HEIGHT,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: space[3],
    },
  }),
);
