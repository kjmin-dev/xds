import { useEffect, useState } from "react";
import {
  Animated,
  Easing,
  I18nManager,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { useAnimated, useReducedMotion } from "./motion.ts";
import { themed, useColors, useTheme } from "./theme.ts";

/** How much of the bar the part is that goes across one of unknown length. */
const PASSING = 2 / 5;

/**
 * How far along something is, from 0 to 1. `label` says what is progressing; a screen reader reads
 * it with the percentage. Without a `value` the work is of unknown length: a part of the bar goes
 * across it, and a screen reader hears no percentage.
 */
export function ProgressBar({
  value,
  label,
  style,
}: {
  /** How far along, from 0 to 1. Without it the work is of unknown length. */
  value?: number | undefined;
  label: string;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  const colors = useColors();
  const fraction = value === undefined ? undefined : Math.min(1, Math.max(0, value));
  return (
    <View
      accessible
      role="progressbar"
      aria-label={label}
      {...(fraction === undefined
        ? {}
        : {
            "aria-valuemin": 0,
            "aria-valuemax": 100,
            "aria-valuenow": Math.round(fraction * 100),
          })}
      style={[[styles.track, { backgroundColor: colors.progressTrack }], style]}
    >
      {fraction === undefined ? (
        <PassingFill />
      ) : (
        <View
          style={[
            styles.fill,
            { width: `${fraction * 100}%`, backgroundColor: colors.progressFill },
          ]}
        />
      )}
    </View>
  );
}

/**
 * The part that comes in at the start of the bar and leaves at its end, over and over. Where the
 * person asks for less motion nothing goes across: the whole bar has a paler fill.
 */
function PassingFill() {
  const styles = useStyles();
  const colors = useColors();
  const { motion } = useTheme();
  const reduced = useReducedMotion();
  const pass = useAnimated(0);
  // The native driver moves a view by points, not by a part of its parent.
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (reduced || width === 0) return;
    const [x1, y1, x2, y2] = motion.easing.standard;
    pass.setValue(0);
    const passes = Animated.loop(
      Animated.timing(pass, {
        toValue: 1,
        duration: motion.duration.pulse,
        easing: Easing.bezier(x1, y1, x2, y2),
        useNativeDriver: true,
      }),
    );
    passes.start();
    return () => passes.stop();
  }, [motion, pass, reduced, width]);

  if (reduced) {
    return <View style={[styles.fill, styles.still, { backgroundColor: colors.progressFill }]} />;
  }
  const away = I18nManager.isRTL ? -width : width;
  return (
    <View
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      style={StyleSheet.absoluteFill}
    >
      <Animated.View
        style={[
          styles.fill,
          styles.passing,
          {
            backgroundColor: colors.progressFill,
            // Out of sight until the bar's width is known.
            opacity: width === 0 ? 0 : 1,
            transform: [
              {
                translateX: pass.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-away * PASSING, away],
                }),
              },
            ],
          },
        ]}
      />
    </View>
  );
}

const useStyles = themed(({ radius, size }) => {
  const control = size.touch;
  return StyleSheet.create({
    track: {
      alignSelf: "stretch",
      height: control.progress,
      borderRadius: radius.full,
      overflow: "hidden",
    },
    fill: {
      height: "100%",
      borderRadius: radius.full,
    },
    passing: {
      width: `${PASSING * 100}%`,
    },
    still: {
      width: "100%",
      opacity: 0.5,
    },
  });
});
