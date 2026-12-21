import { externalLink } from "@acme/tokens/icons";
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { useDefaults } from "./defaults.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./labels.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type SourceItem = {
  id: string;
  title: string;
  url?: string;
  domain?: string;
  snippet?: string;
};

export type SourcesVariant = "inline" | "list";

export type SourcesProps = {
  label: string;
  items: readonly SourceItem[];
  variant?: SourcesVariant;
  onSelect?: (id: string) => void;
  style?: StyleProp<ViewStyle>;
};

const useStyles = themed(({ border, radius, space }) =>
  StyleSheet.create({
    root: {
      gap: space[2],
    },
    inlineRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: space["1_5"],
    },
    pill: {
      flexDirection: "row",
      alignItems: "center",
      gap: space["1_5"],
      paddingHorizontal: space["2_5"],
      paddingVertical: space[1],
      borderRadius: radius.full,
    },
    list: {
      gap: space[2],
    },
    card: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: space["2_5"],
      padding: space["2_5"],
      borderRadius: radius.md,
      borderWidth: border.width.thin,
    },
    indexBadge: {
      minWidth: 20,
      height: 20,
      borderRadius: radius.full,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: space[1],
    },
    cardBody: {
      flex: 1,
      gap: space["0_5"],
    },
  }),
);

export function Sources({ label, items, variant: givenVariant, onSelect, style }: SourcesProps) {
  const defaults = useDefaults("Sources");
  const variant = givenVariant ?? defaults.variant ?? "inline";
  const labels = useLabels();
  const heading = label || labels.sources;
  const styles = useStyles();
  const colors = useColors();

  return (
    <View accessibilityLabel={heading} style={[styles.root, style]}>
      <Text variant="footnote" tone="secondary">
        {heading}
      </Text>
      {variant === "inline" ? (
        <View style={styles.inlineRow}>
          {items.map((item, index) => {
            const meta = item.domain ?? item.title;
            const accessible = [String(index + 1), item.title, item.domain]
              .filter(Boolean)
              .join(", ");
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={accessible}
                onPress={() => onSelect?.(item.id)}
                style={({ pressed }) => [
                  styles.pill,
                  {
                    backgroundColor: pressed ? colors.chipBackgroundPressed : colors.chipBackground,
                  },
                ]}
              >
                <Text variant="footnote" tone="secondary">
                  {String(index + 1)}
                </Text>
                <Text variant="footnote" tone="inherit" style={{ color: colors.chipText }}>
                  {meta}
                </Text>
                {item.url ? (
                  <Icon icon={externalLink} size="xs" color={colors.textSecondary} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View style={styles.list}>
          {items.map((item, index) => {
            const accessible = [String(index + 1), item.title, item.domain]
              .filter(Boolean)
              .join(", ");
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={accessible}
                onPress={() => onSelect?.(item.id)}
                style={({ pressed }) => [
                  styles.card,
                  {
                    backgroundColor: pressed ? colors.backgroundBase : colors.backgroundSurface,
                    borderColor: colors.borderDefault,
                  },
                ]}
              >
                <View style={[styles.indexBadge, { backgroundColor: colors.chipBackground }]}>
                  <Text variant="footnote" tone="inherit" style={{ color: colors.chipText }}>
                    {String(index + 1)}
                  </Text>
                </View>
                <View style={styles.cardBody}>
                  <Text variant="label">{item.title}</Text>
                  {item.domain || item.url ? (
                    <Text variant="footnote" tone="secondary">
                      {item.domain ?? item.url}
                    </Text>
                  ) : null}
                  {item.snippet ? (
                    <Text variant="detail" tone="secondary">
                      {item.snippet}
                    </Text>
                  ) : null}
                </View>
                {item.url ? (
                  <Icon icon={externalLink} size="xs" color={colors.textSecondary} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}
