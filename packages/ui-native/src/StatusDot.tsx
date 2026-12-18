import { useEffect, useState } from "react";
import { Animated, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { useDefaults } from "./defaults.ts";
import { useReducedMotion } from "./motion.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type StatusDotTone = "neutral" | "accent" | "success" | "warning" | "danger";
export type StatusDotSize = "sm" | "md" | "lg";

export type StatusDotProps = {
  tone?: StatusDotTone;
  size?: StatusDotSize;
  pulse?: boolean;
  label?: string;
  style?: StyleProp<ViewStyle>;
};

const DIAMETER: Record<StatusDotSize, number> = { sm: 6, md: 8, lg: 10 };

const useStyles = themed(({ space }) =>
  StyleSheet.create({
    root: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[2],
    },
    dotWrap: {
      alignItems: "center",
      justifyContent: "center",
    },
    pulseRing: {
      position: "absolute",
    },
  }),
);

/** Compact semantic status indicator dot with optional reduced-motion-aware pulse and label. */
export function StatusDot({ tone, size, pulse = false, label, style }: StatusDotProps) {
  const defaults = useDefaults("StatusDot");
  const resolvedTone = tone ?? defaults?.tone ?? "neutral";
  const resolvedSize = size ?? defaults?.size ?? "md";
  const styles = useStyles();
  const colors = useColors();
  const reduced = useReducedMotion();
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!pulse || reduced) {
      anim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(anim, {
        toValue: 1,
        duration: 1600,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [anim, pulse, reduced]);

  const dotColor =
    resolvedTone === "accent"
      ? colors.textAccent
      : resolvedTone === "success"
        ? colors.statusSuccess
        : resolvedTone === "warning"
          ? colors.statusWarning
          : resolvedTone === "danger"
            ? colors.statusDanger
            : colors.textSecondary;
  const diameter = DIAMETER[resolvedSize];

  return (
    <View style={[styles.root, style]}>
      <View
        style={[styles.dotWrap, { width: diameter, height: diameter }]}
        importantForAccessibility={label ? "no-hide-descendants" : "auto"}
      >
        {pulse && !reduced ? (
          <Animated.View
            style={[
              styles.pulseRing,
              {
                width: diameter,
                height: diameter,
                borderRadius: diameter / 2,
                backgroundColor: dotColor,
                opacity: anim.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.5, 0, 0] }),
                transform: [
                  {
                    scale: anim.interpolate({
                      inputRange: [0, 0.7, 1],
                      outputRange: [1, 2.2, 2.2],
                    }),
                  },
                ],
              },
            ]}
          />
        ) : null}
        <View
          style={{
            width: diameter,
            height: diameter,
            borderRadius: diameter / 2,
            backgroundColor: dotColor,
          }}
        />
      </View>
      {label ? <Text variant="detail">{label}</Text> : null}
    </View>
  );
}
