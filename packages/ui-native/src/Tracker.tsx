import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { useDefaults } from "./defaults.ts";
import { themed, useColors } from "./theme.ts";

export type TrackerTone = "success" | "warning" | "danger" | "info" | "empty";
export type TrackerSize = "sm" | "md" | "lg";

export type TrackerSegment = {
  id: string;
  tone: TrackerTone;
  label?: string;
};

export type TrackerProps = {
  label: string;
  segments: readonly TrackerSegment[];
  size?: TrackerSize;
  style?: StyleProp<ViewStyle>;
};

const useStyles = themed(({ radius }) =>
  StyleSheet.create({
    root: {
      flexDirection: "row",
      alignItems: "stretch",
      gap: 2,
    },
    segment: {
      flex: 1,
      minWidth: 2,
      borderRadius: radius.sm,
    },
  }),
);

/** Compact horizontal strip of status blocks showing uptime, health, or discrete interval states. */
export function Tracker({ label, segments, size, style }: TrackerProps) {
  const defaults = useDefaults("Tracker");
  const resolvedSize = size ?? defaults?.size ?? "md";
  const styles = useStyles();
  const colors = useColors();
  const height = resolvedSize === "sm" ? 16 : resolvedSize === "lg" ? 32 : 24;

  const toneColor = (tone: TrackerTone): string => {
    switch (tone) {
      case "success":
        return colors.trackerSuccess;
      case "warning":
        return colors.trackerWarning;
      case "danger":
        return colors.trackerDanger;
      case "info":
        return colors.trackerInfo;
      default:
        return colors.trackerEmpty;
    }
  };

  return (
    <View accessible accessibilityLabel={label} style={[styles.root, { height }, style]}>
      {segments.map((segment) => (
        <View
          key={segment.id}
          accessibilityLabel={segment.label ?? segment.tone}
          style={[styles.segment, { backgroundColor: toneColor(segment.tone) }]}
        />
      ))}
    </View>
  );
}
