import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type TimelineTone = "neutral" | "accent" | "success" | "warning" | "danger";

export type TimelineItem = {
  id: string;
  title: string;
  description?: string;
  timestamp?: string;
  tone?: TimelineTone;
};

export type TimelineProps = {
  items: readonly TimelineItem[];
  style?: StyleProp<ViewStyle>;
};

const useStyles = themed(({ border, space }) =>
  StyleSheet.create({
    item: {
      flexDirection: "row",
      gap: space[3],
    },
    rail: {
      alignItems: "center",
      paddingTop: 6,
    },
    dot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    line: {
      width: border.width.thin,
      flex: 1,
      minHeight: space[4],
      marginTop: space[1],
    },
    content: {
      flex: 1,
      gap: space[1],
      paddingBottom: space[4],
    },
    contentLast: {
      paddingBottom: 0,
    },
    header: {
      flexDirection: "row",
      alignItems: "baseline",
      justifyContent: "space-between",
      gap: space[2],
    },
    title: {
      flexShrink: 1,
    },
  }),
);

/** Displays a chronological vertical list of events with status markers and connecting rails. */
export function Timeline({ items, style }: TimelineProps) {
  const styles = useStyles();
  const colors = useColors();

  return (
    <View style={style}>
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        const tone = item.tone ?? "neutral";
        const dotColor =
          tone === "accent"
            ? colors.textAccent
            : tone === "success"
              ? colors.statusSuccess
              : tone === "warning"
                ? colors.statusWarning
                : tone === "danger"
                  ? colors.statusDanger
                  : colors.textSecondary;
        return (
          <View key={item.id} style={styles.item}>
            <View style={styles.rail} importantForAccessibility="no-hide-descendants">
              <View style={[styles.dot, { backgroundColor: dotColor }]} />
              {!isLast ? (
                <View style={[styles.line, { backgroundColor: colors.borderDefault }]} />
              ) : null}
            </View>
            <View style={[styles.content, isLast && styles.contentLast]}>
              <View style={styles.header}>
                <Text variant="body-strong" style={styles.title}>
                  {item.title}
                </Text>
                {item.timestamp ? (
                  <Text variant="detail" tone="secondary">
                    {item.timestamp}
                  </Text>
                ) : null}
              </View>
              {item.description ? (
                <Text variant="detail" tone="secondary">
                  {item.description}
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
