import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { useDefaults } from "./defaults.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type DescriptionListLayout = "stacked" | "horizontal" | "grid";

export type DescriptionItem = {
  id?: string;
  term: string;
  description: string;
};

export type DescriptionListProps = {
  items: readonly DescriptionItem[];
  layout?: DescriptionListLayout;
  columns?: number;
  style?: StyleProp<ViewStyle>;
};

const useStyles = themed(({ border, space }) =>
  StyleSheet.create({
    root: {
      gap: space[3],
    },
    grid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: space[4],
    },
    stackedItem: {
      gap: space[1],
    },
    horizontalItem: {
      flexDirection: "row",
      alignItems: "baseline",
      justifyContent: "space-between",
      gap: space[4],
      paddingBottom: space[2],
      borderBottomWidth: border.width.thin,
    },
    horizontalLast: {
      paddingBottom: 0,
      borderBottomWidth: 0,
    },
    gridItem: {
      gap: space[1],
      minWidth: 120,
      flexGrow: 1,
    },
  }),
);

/** Displays structured term-and-description metadata pairs. */
export function DescriptionList({ items, layout, columns = 2, style }: DescriptionListProps) {
  const defaults = useDefaults("DescriptionList");
  const resolvedLayout = layout ?? defaults?.layout ?? "stacked";
  const styles = useStyles();
  const colors = useColors();
  const clampedCols = columns <= 1 ? 1 : columns >= 3 ? 3 : 2;

  if (resolvedLayout === "grid") {
    const basis = clampedCols === 1 ? "100%" : clampedCols === 3 ? "30%" : "45%";
    return (
      <View style={[styles.grid, style]}>
        {items.map((item, index) => (
          <View
            key={item.id ?? `${item.term}-${index}`}
            style={[styles.gridItem, { flexBasis: basis }]}
          >
            <Text variant="detail" tone="secondary">
              {item.term}
            </Text>
            <Text variant="body">{item.description}</Text>
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={[styles.root, style]}>
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <View
            key={item.id ?? `${item.term}-${index}`}
            style={
              resolvedLayout === "horizontal"
                ? [
                    styles.horizontalItem,
                    { borderBottomColor: colors.borderDefault },
                    isLast && styles.horizontalLast,
                  ]
                : styles.stackedItem
            }
          >
            <Text variant="detail" tone="secondary">
              {item.term}
            </Text>
            <Text variant="body">{item.description}</Text>
          </View>
        );
      })}
    </View>
  );
}
