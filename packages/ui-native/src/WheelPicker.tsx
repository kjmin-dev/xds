import { type ComponentRef, memo, useCallback, useEffect, useRef, useState } from "react";
import {
  type AccessibilityActionEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  type StyleProp,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import { GestureHandlerRootView, ScrollView } from "react-native-gesture-handler";
import { useSheetPan } from "./BottomSheet.tsx";
import { triggerHaptic, useLatest, useReducedMotion } from "./motion.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors, useControl, useTheme } from "./theme.ts";
import { wheelFollows, wheelRests, wheelRow, wheelStep } from "./wheelTurn.ts";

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

const VISIBLE_ROWS = 5;
const PAD_ROWS = Math.floor(VISIBLE_ROWS / 2);

type WheelItemRowProps = {
  option: WheelOption;
  index: number;
  /** Under the middle of the wheel: the option it would settle on. */
  middle: boolean;
  disabled: boolean;
  height: number;
  onSelect: (index: number) => void;
};

const WheelItemRow = memo(
  ({ option, index, middle, disabled, height, onSelect }: WheelItemRowProps) => {
    const styles = useStyles();
    const colors = useColors();
    const rowDisabled = disabled || option.disabled === true;
    return (
      <Pressable
        accessible={false}
        disabled={rowDisabled}
        onPress={() => onSelect(index)}
        style={[styles.row, { height }]}
      >
        <Text
          variant={middle ? "body-strong" : "body"}
          tone="inherit"
          numberOfLines={1}
          style={{
            color: rowDisabled
              ? colors.textDisabled
              : middle
                ? colors.textPrimary
                : colors.textSecondary,
          }}
        >
          {option.label}
        </Text>
      </Pressable>
    );
  },
);

/**
 * A wheel that turns under the finger and settles on one option, past any that cannot be chosen.
 * A press on an option turns the wheel to it. A screen reader adjusts it one option at a time.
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
  const { space, typography } = useTheme();
  const { fontScale } = useWindowDimensions();
  const reduced = useReducedMotion();
  const sheetPan = useSheetPan();
  const wheelRef = useRef<ComponentRef<typeof ScrollView>>(null);

  // A row grows with the system's text size, which only needs to be enough for its line.
  const rowHeight = Math.max(
    useControl().listRowCompact,
    Math.ceil(typography.body.lineHeight * fontScale) + 2 * space[1],
  );
  const chosen = options.findIndex((option) => option.value === value);
  const at = Math.max(0, chosen);
  const [middle, setMiddle] = useState(at);
  // Whether a finger turns the wheel, or turned it and it has not come to rest.
  const turning = useRef(false);
  const offset = useRef(at * rowHeight);
  // Only where it opens: a later value is scrolled to.
  const [opensAt] = useState(() => ({ x: 0, y: at * rowHeight }));
  // Each rest counts here, so that the effect below runs again even when the owner keeps its
  // value, and turns the wheel back to it.
  const [rests, setRests] = useState(0);

  useEffect(() => {
    const y = wheelFollows(at, rowHeight, offset.current, turning.current);
    if (y !== undefined) wheelRef.current?.scrollTo({ y, animated: !reduced });
  }, [at, rowHeight, reduced, rests]);

  const latestRef = useLatest({ options, chosen, disabled, onChange });
  const select = useCallback(
    (index: number) => {
      const { options: all, chosen: current, disabled: off, onChange: notify } = latestRef.current;
      const option = all[index];
      if (off || !option || option.disabled || index === current) return;
      triggerHaptic("selection");
      notify?.(option.value);
    },
    [latestRef],
  );

  const rest = () => {
    if (!turning.current) return;
    turning.current = false;
    const { report } = wheelRests(options, offset.current, rowHeight, chosen);
    if (report !== undefined) onChange?.(report);
    setRests((n) => n + 1);
  };
  const turned = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = nativeEvent.contentOffset.y;
    const row = wheelRow(offset.current, rowHeight, options.length);
    if (row === middle) return;
    setMiddle(row);
    // Each option that passes is felt, as on the platform's own wheels.
    if (turning.current) triggerHaptic("selection");
  };
  const adjust = ({ nativeEvent }: AccessibilityActionEvent) => {
    const next = wheelStep(options, chosen, nativeEvent.actionName === "increment" ? 1 : -1);
    if (next !== undefined) select(next);
  };

  return (
    // Its own root, so that an app needs none around it. Inside another it does nothing.
    <GestureHandlerRootView style={[styles.root, style]}>
      <Text variant="label" tone={disabled ? "secondary" : "primary"}>
        {label}
      </Text>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        accessibilityValue={{ text: options[chosen]?.label ?? value }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={adjust}
        style={[
          styles.wheel,
          {
            height: rowHeight * VISIBLE_ROWS,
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
              top: rowHeight * PAD_ROWS,
              height: rowHeight,
              backgroundColor: colors.backgroundSurface,
              borderColor: colors.borderDefault,
            },
          ]}
        />
        <ScrollView
          ref={wheelRef}
          // In a sheet, a drag on the wheel turns it and does not move the sheet.
          {...(sheetPan && { block: sheetPan })}
          nestedScrollEnabled
          scrollEnabled={!disabled}
          showsVerticalScrollIndicator={false}
          scrollsToTop={false}
          snapToInterval={rowHeight}
          decelerationRate="fast"
          contentOffset={opensAt}
          contentContainerStyle={{ paddingVertical: rowHeight * PAD_ROWS }}
          scrollEventThrottle={16}
          onScroll={turned}
          onScrollBeginDrag={() => {
            turning.current = true;
          }}
          onScrollEndDrag={({ nativeEvent }) => {
            // Let go exactly on an option, the wheel does not move on, and no end follows.
            const y = nativeEvent.targetContentOffset?.y ?? nativeEvent.contentOffset.y;
            offset.current = nativeEvent.contentOffset.y;
            if (Math.abs(y - offset.current) < 1 && Math.abs(offset.current % rowHeight) < 1)
              rest();
          }}
          onMomentumScrollEnd={({ nativeEvent }) => {
            offset.current = nativeEvent.contentOffset.y;
            rest();
          }}
        >
          {options.map((option, index) => (
            <WheelItemRow
              key={option.value}
              option={option}
              index={index}
              middle={index === middle}
              disabled={disabled}
              height={rowHeight}
              onSelect={select}
            />
          ))}
        </ScrollView>
      </View>
    </GestureHandlerRootView>
  );
}

const useStyles = themed(({ border, radius, space }) =>
  StyleSheet.create({
    root: {
      width: "100%",
      gap: space[1],
    },
    wheel: {
      borderWidth: border.width.thin,
      borderRadius: radius.md,
      overflow: "hidden",
    },
    highlight: {
      position: "absolute",
      start: 0,
      end: 0,
      borderTopWidth: border.width.thin,
      borderBottomWidth: border.width.thin,
    },
    row: {
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: space[3],
    },
  }),
);
