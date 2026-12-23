import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { nameLabel } from "./labels-core.ts";
import { useLabels } from "./labels.ts";
import { Sparkline } from "./Sparkline.tsx";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type StatDeltaTone = "neutral" | "success" | "danger";

export type StatCardProps = {
  label: string;
  value: string;
  delta?: string;
  deltaTone?: StatDeltaTone;
  description?: string;
  sparkline?: readonly number[];
  style?: StyleProp<ViewStyle>;
};

const useStyles = themed(({ border, radius, space }) =>
  StyleSheet.create({
    root: {
      gap: space[2],
      padding: space[4],
      borderWidth: border.width.thin,
      borderRadius: radius.lg,
    },
    body: {
      flexDirection: "row",
      alignItems: "flex-end",
      justifyContent: "space-between",
      gap: space[3],
    },
    valueRow: {
      flexDirection: "row",
      alignItems: "baseline",
      flexWrap: "wrap",
      gap: space[2],
      flexShrink: 1,
    },
    tabular: {
      fontVariant: ["tabular-nums"],
    },
  }),
);

/** Displays a KPI metric with a label, tabular-numeral value, optional delta, description, and sparkline. */
export function StatCard({
  label,
  value,
  delta,
  deltaTone = "neutral",
  description,
  sparkline,
  style,
}: StatCardProps) {
  const styles = useStyles();
  const colors = useColors();
  const deltaColor =
    deltaTone === "success"
      ? colors.statusSuccess
      : deltaTone === "danger"
        ? colors.statusDanger
        : colors.textSecondary;
  const labels = useLabels();
  const sparkTone =
    deltaTone === "success" ? "success" : deltaTone === "danger" ? "danger" : "accent";

  return (
    <View
      style={[
        styles.root,
        { borderColor: colors.borderDefault, backgroundColor: colors.backgroundSurface },
        style,
      ]}
    >
      <Text variant="detail" tone="secondary">
        {label}
      </Text>
      <View style={styles.body}>
        <View style={styles.valueRow}>
          <Text variant="title" style={styles.tabular}>
            {value}
          </Text>
          {delta ? (
            <Text variant="detail" tone="inherit" style={[styles.tabular, { color: deltaColor }]}>
              {delta}
            </Text>
          ) : null}
        </View>
        {sparkline && sparkline.length > 0 ? (
          <Sparkline data={sparkline} label={nameLabel(labels.trend, label)} tone={sparkTone} />
        ) : null}
      </View>
      {description ? (
        <Text variant="detail" tone="secondary">
          {description}
        </Text>
      ) : null}
    </View>
  );
}
