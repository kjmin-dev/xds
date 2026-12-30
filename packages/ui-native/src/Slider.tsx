import { useLayoutEffect, useRef } from "react";
import {
  type AccessibilityActionEvent,
  I18nManager,
  Platform,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { useLabels } from "./labels.ts";
import { usePanHandlers } from "./motion.ts";
import {
  formatRangeValue,
  formatValue,
  fraction,
  moveRangeThumb,
  nearestThumb,
  normalizeRange,
  rawValueAt,
  snap,
  valueAt,
} from "./sliderValues.ts";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { themed, useColors, useControl } from "./theme.ts";

export type SliderProps = {
  /** Always visible, above the track. It is also what a screen reader calls the slider. */
  label: string;
  min?: number;
  max?: number;
  /** Values snap to whole steps from `min`, and the screen reader's adjust gestures move one. */
  step?: number;
  disabled?: boolean;
  /** Shows the current value (or bounds in `range` mode) at the end of the label row. */
  showValue?: boolean;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
} & (
  | {
      range?: false;
      value: number;
      onChange: (value: number) => void;
      /**
       * Called with the value once the person is done with a change: as a press or a drag ends,
       * and after a step of a screen reader.
       */
      onChangeEnd?: ((value: number) => void) | undefined;
    }
  | {
      /** Enables two-thumb range selection with lower and upper bounds that never cross. */
      range: true;
      values: readonly [number, number];
      onValuesChange: (values: [number, number]) => void;
      /** The same as `onChangeEnd`, for the bounds. */
      onValuesChangeEnd?: ((values: [number, number]) => void) | undefined;
    }
);

const ACTIONS = [{ name: "increment" }, { name: "decrement" }];

/**
 * Picks a number in a range—or with `range` a lower and upper bound with two thumbs—by dragging
 * the thumb or pressing the track where the thumb should go.
 */
export function Slider(props: SliderProps) {
  const { label, min = 0, max = 100, step = 1, disabled = false, showValue = false, style } = props;
  const styles = useStyles();
  const colors = useColors();
  const labels = useLabels();
  const thumb = useControl().sliderThumb;
  const rangeSpec = { min, max, step };
  const isRange = props.range === true;
  const singleValue = isRange ? min : props.value;
  const bounds: [number, number] = isRange ? normalizeRange(props.values, rangeSpec) : [min, max];

  // The responder is created once, so it reads what changes through refs.
  // Not `useLatest`: a move also writes the value it sent here, ahead of the render that brings
  // it back.
  const latest = useRef({
    props,
    singleValue,
    bounds,
    rangeSpec,
    disabled,
    thumb,
  });
  useLayoutEffect(() => {
    latest.current = { props, singleValue, bounds, rangeSpec, disabled, thumb };
  });
  const width = useRef(0);
  const startX = useRef(0);
  const activeThumb = useRef<0 | 1 | null>(null);
  // Whether this press has changed anything yet, and what it told the app last: the app may not
  // have given that back when the press ends.
  const changed = useRef<{ value: number; values: [number, number] } | null>(null);

  const moveSingleTo = (next: number) => {
    const cur = latest.current;
    if (cur.props.range === true) return;
    if (next === cur.singleValue) return;
    // Moves come faster than renders; this keeps a move to the same step from calling twice.
    cur.singleValue = next;
    changed.current = { value: next, values: cur.bounds };
    cur.props.onChange(next);
  };

  const moveRangeTo = (thumbIndex: 0 | 1, target: number) => {
    const cur = latest.current;
    if (cur.props.range !== true) return;
    const next = moveRangeThumb(cur.bounds, thumbIndex, target, cur.rangeSpec);
    if (next[0] === cur.bounds[0] && next[1] === cur.bounds[1]) return;
    cur.bounds = next;
    changed.current = { value: cur.singleValue, values: next };
    cur.props.onValuesChange(next);
  };

  const finish = () => {
    const last = changed.current;
    changed.current = null;
    if (!last) return;
    const given = latest.current.props;
    if (given.range === true) given.onValuesChangeEnd?.(last.values);
    else given.onChangeEnd?.(last.value);
  };

  const panHandlers = usePanHandlers(() => ({
    onStartShouldSetPanResponder: () => !latest.current.disabled,
    onMoveShouldSetPanResponder: () => !latest.current.disabled,
    // A drag that strays up or down still belongs to the slider, not to a scroll view around it.
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (event) => {
      // The track and the thumbs take no touches, so the point is measured from this view.
      startX.current = event.nativeEvent.locationX;
      const cur = latest.current;
      if (cur.props.range === true) {
        const raw = rawValueAt(
          startX.current,
          width.current,
          cur.thumb,
          I18nManager.isRTL,
          cur.rangeSpec,
        );
        // When both thumbs overlap and the press lands right on them, wait for drag direction.
        if (
          cur.bounds[0] === cur.bounds[1] &&
          Math.abs(raw - cur.bounds[0]) < cur.rangeSpec.step / 2
        ) {
          activeThumb.current = null;
          return;
        }
        const picked = nearestThumb(raw, cur.bounds, cur.rangeSpec);
        activeThumb.current = picked;
        moveRangeTo(picked, raw);
        return;
      }
      moveSingleTo(
        valueAt(startX.current, width.current, cur.thumb, I18nManager.isRTL, cur.rangeSpec),
      );
    },
    onPanResponderMove: (_, gesture) => {
      const x = startX.current + gesture.dx;
      const cur = latest.current;
      if (cur.props.range === true) {
        const raw = rawValueAt(x, width.current, cur.thumb, I18nManager.isRTL, cur.rangeSpec);
        if (activeThumb.current === null) {
          if (raw === cur.bounds[0]) return;
          activeThumb.current = raw < cur.bounds[0] ? 0 : 1;
        }
        moveRangeTo(activeThumb.current, raw);
        return;
      }
      moveSingleTo(valueAt(x, width.current, cur.thumb, I18nManager.isRTL, cur.rangeSpec));
    },
    onPanResponderRelease: () => {
      activeThumb.current = null;
      finish();
    },
    onPanResponderTerminate: () => {
      activeThumb.current = null;
      finish();
    },
  }));

  const adjustSingle = (event: AccessibilityActionEvent) => {
    const cur = latest.current;
    if (cur.disabled) return;
    const direction = event.nativeEvent.actionName === "increment" ? 1 : -1;
    moveSingleTo(snap(cur.singleValue + direction * cur.rangeSpec.step, cur.rangeSpec));
    finish();
  };

  const adjustRange = (thumbIndex: 0 | 1, event: AccessibilityActionEvent) => {
    const cur = latest.current;
    if (cur.disabled) return;
    const direction = event.nativeEvent.actionName === "increment" ? 1 : -1;
    moveRangeTo(thumbIndex, cur.bounds[thumbIndex] + direction * cur.rangeSpec.step);
    finish();
  };

  const fill = disabled ? colors.sliderDisabledFill : colors.sliderFill;
  const thumbBorder = disabled ? colors.sliderDisabledFill : colors.sliderThumbBorder;
  const shown = isRange ? formatRangeValue(bounds, rangeSpec) : formatValue(singleValue, rangeSpec);
  const along = fraction(singleValue, rangeSpec);
  const startAlong = fraction(bounds[0], rangeSpec);
  const endAlong = fraction(bounds[1], rangeSpec);

  return (
    <View style={[styles.slider, style]}>
      <View style={styles.labels}>
        <Text variant="label" tone={disabled ? "secondary" : "primary"} style={styles.label}>
          {label}
        </Text>
        {showValue && (
          // The slider says its value itself; read here too, it would be heard twice.
          <View aria-hidden>
            <Text variant="detail" tone="secondary" style={styles.number}>
              {shown}
            </Text>
          </View>
        )}
      </View>
      {isRange ? (
        <View
          onLayout={(event) => {
            width.current = event.nativeEvent.layout.width;
          }}
          {...panHandlers}
          style={styles.area}
        >
          <View style={styles.rail}>
            <View style={[styles.track, { backgroundColor: colors.sliderTrack }]} />
            <View
              style={[
                styles.rangeFill,
                {
                  start: `${startAlong * 100}%`,
                  end: `${(1 - endAlong) * 100}%`,
                  backgroundColor: fill,
                },
              ]}
            />
            <View
              style={[
                styles.thumb,
                {
                  start: `${startAlong * 100}%`,
                  backgroundColor: colors.sliderThumb,
                  borderColor: thumbBorder,
                },
              ]}
            />
            <View
              style={[
                styles.thumb,
                {
                  start: `${endAlong * 100}%`,
                  backgroundColor: colors.sliderThumb,
                  borderColor: thumbBorder,
                },
              ]}
            />
          </View>
          {/* Separate adjustable accessibility nodes for each bound; pointerEvents="none" keeps
              touch coordinates measured relative to the outer area. */}
          <View pointerEvents="none" style={styles.a11yRail}>
            <View
              accessible
              pointerEvents="none"
              accessibilityRole="adjustable"
              aria-label={`${label}, ${labels.start}`}
              aria-disabled={disabled}
              aria-valuemin={min}
              aria-valuemax={bounds[1]}
              aria-valuenow={bounds[0]}
              {...(Platform.OS === "ios"
                ? { "aria-valuetext": formatValue(bounds[0], rangeSpec) }
                : {})}
              accessibilityActions={disabled ? [] : ACTIONS}
              onAccessibilityAction={(event) => adjustRange(0, event)}
              style={[styles.a11yThumb, { start: `${startAlong * 100}%` }]}
            />
            <View
              accessible
              pointerEvents="none"
              accessibilityRole="adjustable"
              aria-label={`${label}, ${labels.end}`}
              aria-disabled={disabled}
              aria-valuemin={bounds[0]}
              aria-valuemax={max}
              aria-valuenow={bounds[1]}
              {...(Platform.OS === "ios"
                ? { "aria-valuetext": formatValue(bounds[1], rangeSpec) }
                : {})}
              accessibilityActions={disabled ? [] : ACTIONS}
              onAccessibilityAction={(event) => adjustRange(1, event)}
              style={[styles.a11yThumb, { start: `${endAlong * 100}%` }]}
            />
          </View>
        </View>
      ) : (
        <View
          accessible
          // Not `role="slider"`: in React Native 0.88 it loses VoiceOver's adjustable trait, and
          // with it the swipe that changes the value; TalkBack reads out a new value only for this.
          accessibilityRole="adjustable"
          aria-label={label}
          aria-disabled={disabled}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={singleValue}
          // iOS reads a value without text as a percentage of the range, which is not the number
          // shown unless the range is 0 to 100. Android reads the numbers as they are.
          {...(Platform.OS === "ios" ? { "aria-valuetext": shown } : {})}
          accessibilityActions={disabled ? [] : ACTIONS}
          onAccessibilityAction={adjustSingle}
          onLayout={(event) => {
            width.current = event.nativeEvent.layout.width;
          }}
          {...panHandlers}
          style={styles.area}
        >
          {/* The rail is where the thumb's center travels: half a thumb in from each end, so the
              thumb never hangs past the track. The track and the fill reach back out to the ends
              from it; the fill ends at the thumb's center. */}
          <View style={styles.rail}>
            <View style={[styles.track, { backgroundColor: colors.sliderTrack }]} />
            <View style={[styles.fill, { end: `${(1 - along) * 100}%`, backgroundColor: fill }]} />
            <View
              style={[
                styles.thumb,
                {
                  start: `${along * 100}%`,
                  backgroundColor: colors.sliderThumb,
                  borderColor: thumbBorder,
                },
              ]}
            />
          </View>
        </View>
      )}
    </View>
  );
}

const useStyles = themed(({ border, radius, space, size }) => {
  const control = size.touch;
  const THUMB = control.sliderThumb;
  const TARGET = control.targetMin;
  return StyleSheet.create({
    slider: {
      alignSelf: "stretch",
    },
    labels: {
      flexDirection: "row",
      // The value is set in a different role from the label; they share a baseline.
      alignItems: "baseline",
      gap: space[3],
    },
    label: {
      flex: 1,
    },
    number: {
      // Digits of one width, so the value does not shift as it changes.
      fontVariant: ["tabular-nums"],
    },
    // As tall as the smallest target, with the track across its middle. The height above the
    // thumb is what separates it from the label, so the column needs no gap.
    area: {
      height: TARGET,
      justifyContent: "center",
    },
    rail: {
      height: control.sliderTrack,
      marginHorizontal: THUMB / 2,
      // Only the area above takes touches: a touch on the thumb is then measured from the area.
      pointerEvents: "none",
    },
    track: {
      position: "absolute",
      top: 0,
      bottom: 0,
      start: -THUMB / 2,
      end: -THUMB / 2,
      borderRadius: radius.full,
    },
    fill: {
      position: "absolute",
      top: 0,
      bottom: 0,
      start: -THUMB / 2,
      borderRadius: radius.full,
    },
    rangeFill: {
      position: "absolute",
      top: 0,
      bottom: 0,
      borderRadius: radius.full,
    },
    thumb: {
      position: "absolute",
      top: (control.sliderTrack - THUMB) / 2,
      width: THUMB,
      height: THUMB,
      marginStart: -THUMB / 2,
      borderWidth: border.width.thick,
      borderRadius: radius.full,
    },
    a11yRail: {
      position: "absolute",
      top: 0,
      bottom: 0,
      start: THUMB / 2,
      end: THUMB / 2,
    },
    a11yThumb: {
      position: "absolute",
      top: 0,
      width: TARGET,
      height: TARGET,
      marginStart: -TARGET / 2,
    },
  });
});
