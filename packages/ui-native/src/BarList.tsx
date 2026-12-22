import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { useDefaults } from "./defaults.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type BarListTone = "accent" | "neutral" | "success" | "warning" | "danger";
export type BarListSize = "sm" | "md";

export type BarListItem = {
  id: string;
  label: string;
  value: number;
  formattedValue?: string;
};

export type BarListProps = {
  label: string;
  items: readonly BarListItem[];
  max?: number;
  tone?: BarListTone;
  size?: BarListSize;
  showValues?: boolean;
  sort?: boolean;
  onSelect?: (id: string) => void;
  style?: StyleProp<ViewStyle>;
};

const useStyles = themed(({ radius, space }) =>
  StyleSheet.create({
    root: {
      gap: space[2],
    },
    row: {
      position: "relative",
      borderRadius: radius.sm,
      overflow: "hidden",
      justifyContent: "center",
    },
    rowSm: {
      minHeight: 28,
    },
    rowMd: {
      minHeight: 36,
    },
    bar: {
      position: "absolute",
      top: 0,
      bottom: 0,
      left: 0,
      borderRadius: radius.sm,
    },
    content: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: space[2],
      paddingVertical: space[1],
      gap: space[2],
    },
    label: {
      flex: 1,
    },
  }),
);

/** Horizontal proportional ranking bars pairing each item label with a relative bar width and value. */
export function BarList({
  label,
  items,
  max,
  tone,
  size,
  showValues = true,
  sort = false,
  onSelect,
  style,
}: BarListProps) {
  const defaults = useDefaults("BarList");
  const resolvedTone = tone ?? defaults?.tone ?? "accent";
  const resolvedSize = size ?? defaults?.size ?? "md";
  const styles = useStyles();
  const colors = useColors();

  const fillColor =
    resolvedTone === "neutral"
      ? colors.barListTrack
      : resolvedTone === "success"
        ? colors.statusSuccessSubtle
        : resolvedTone === "warning"
          ? colors.statusWarningSubtle
          : resolvedTone === "danger"
            ? colors.statusDangerSubtle
            : colors.barListFill;

  const ordered = sort ? [...items].sort((a, b) => b.value - a.value) : [...items];
  const peak =
    max !== undefined && Number.isFinite(max) && max > 0
      ? max
      : ordered.reduce(
          (acc, item) => (Number.isFinite(item.value) ? Math.max(acc, item.value) : acc),
          0,
        );

  return (
    <View accessibilityLabel={label} style={[styles.root, style]}>
      {ordered.map((item) => {
        const safe = Number.isFinite(item.value) ? Math.max(0, item.value) : 0;
        const percent = peak > 0 ? Math.min(100, Math.max(0, (safe / peak) * 100)) : 0;
        const displayValue = item.formattedValue ?? String(item.value);
        const body = (
          <>
            <View
              style={[styles.bar, { width: `${percent}%`, backgroundColor: fillColor }]}
              importantForAccessibility="no-hide-descendants"
            />
            <View style={styles.content}>
              <Text
                variant={resolvedSize === "sm" ? "detail" : "body"}
                style={[styles.label, { color: colors.textPrimary }]}
              >
                {item.label}
              </Text>
              {showValues ? (
                <Text
                  variant={resolvedSize === "sm" ? "detail" : "body"}
                  style={{ color: colors.textSecondary }}
                >
                  {displayValue}
                </Text>
              ) : null}
            </View>
          </>
        );
        return onSelect ? (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={`${item.label}, ${displayValue}`}
            onPress={() => onSelect(item.id)}
            style={[styles.row, resolvedSize === "sm" ? styles.rowSm : styles.rowMd]}
          >
            {body}
          </Pressable>
        ) : (
          <View
            key={item.id}
            style={[styles.row, resolvedSize === "sm" ? styles.rowSm : styles.rowMd]}
          >
            {body}
          </View>
        );
      })}
    </View>
  );
}
