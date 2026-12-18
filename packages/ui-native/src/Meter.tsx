import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { useDefaults } from "./defaults.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type MeterTone = "auto" | "accent" | "success" | "warning" | "danger";

export type MeterProps = {
  value: number;
  label: string;
  min?: number;
  max?: number;
  low?: number;
  high?: number;
  optimum?: number;
  valueLabel?: string;
  tone?: MeterTone;
  style?: StyleProp<ViewStyle>;
};

function resolveTone(
  value: number,
  min: number,
  max: number,
  low: number | undefined,
  high: number | undefined,
  optimum: number | undefined,
  tone: MeterTone,
): Exclude<MeterTone, "auto"> {
  if (tone !== "auto") return tone;
  if (low === undefined && high === undefined) return "accent";
  const clamped = Math.min(max, Math.max(min, value));
  const lo = low ?? min;
  const hi = high ?? max;
  const opt = optimum ?? (min + max) / 2;
  const region = (n: number): 0 | 1 | 2 => (n < lo ? 0 : n > hi ? 2 : 1);
  const distance = Math.abs(region(clamped) - region(opt));
  if (distance === 0) return "success";
  if (distance === 1) return "warning";
  return "danger";
}

const useStyles = themed(({ radius, space }) =>
  StyleSheet.create({
    root: {
      gap: space[2],
      width: "100%",
    },
    header: {
      flexDirection: "row",
      alignItems: "baseline",
      justifyContent: "space-between",
      gap: space[2],
    },
    valueText: {
      fontVariant: ["tabular-nums"],
    },
    track: {
      width: "100%",
      height: space[2],
      borderRadius: radius.full,
      overflow: "hidden",
    },
    fill: {
      height: "100%",
      borderRadius: radius.full,
    },
  }),
);

/** Displays a scalar measurement within a known range with optional threshold coloring. */
export function Meter({
  value,
  label,
  min = 0,
  max = 100,
  low,
  high,
  optimum,
  valueLabel,
  tone,
  style,
}: MeterProps) {
  const defaults = useDefaults("Meter");
  const resolvedInputTone = tone ?? defaults?.tone ?? "auto";
  const styles = useStyles();
  const colors = useColors();
  const span = max - min;
  const clamped = Math.min(max, Math.max(min, value));
  const percent = span > 0 ? ((clamped - min) / span) * 100 : 0;
  const resolved = resolveTone(value, min, max, low, high, optimum, resolvedInputTone);
  const fillColor =
    resolved === "success"
      ? colors.statusSuccess
      : resolved === "warning"
        ? colors.statusWarning
        : resolved === "danger"
          ? colors.statusDanger
          : colors.progressFill;

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: clamped, text: valueLabel }}
      style={[styles.root, style]}
    >
      <View style={styles.header}>
        <Text variant="label">{label}</Text>
        {valueLabel ? (
          <Text variant="detail" tone="secondary" style={styles.valueText}>
            {valueLabel}
          </Text>
        ) : null}
      </View>
      <View style={[styles.track, { backgroundColor: colors.progressTrack }]}>
        <View style={[styles.fill, { width: `${percent}%`, backgroundColor: fillColor }]} />
      </View>
    </View>
  );
}
