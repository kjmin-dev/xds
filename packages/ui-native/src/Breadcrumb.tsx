import { chevronRight } from "@acme/tokens/icons";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./labels.ts";
import { Link } from "./Link.tsx";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

/** One place of a Breadcrumb's trail. */
export type BreadcrumbItem = {
  label: string;
  /** The address the place's link opens, with `Linking.openURL`. */
  href?: string;
  /** Called when the place's link is pressed, before `href` is opened. */
  onPress?: () => void;
};

export type BreadcrumbProps = {
  /**
   * The places from the top of the app down to the current one, which is the last. Every place
   * but the last is a link; the last is where the person is, and is not.
   */
  items: readonly BreadcrumbItem[];
  /** Names the trail for a screen reader: `breadcrumb` from the closest `Labels` by default. */
  label?: string;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

/**
 * Where the current screen sits in the app: the places above it, each a link, then the screen
 * itself. A long trail wraps between places, never between a place and the chevron after it.
 */
export function Breadcrumb({ items, label, style }: BreadcrumbProps) {
  const styles = useStyles();
  const colors = useColors();
  const labels = useLabels();
  const last = items.length - 1;
  return (
    <View role="navigation" aria-label={label ?? labels.breadcrumb} style={[styles.trail, style]}>
      {items.map((item, index) => (
        // Two places of a trail can share a label, so a place is known by where it is.
        <View key={index} style={styles.place}>
          {index === last ? (
            <Text variant="detail" style={{ color: colors.breadcrumbCurrent }}>
              {item.label}
            </Text>
          ) : (
            <>
              <Text variant="detail">
                <Link
                  label={item.label}
                  {...(item.href === undefined ? {} : { href: item.href })}
                  {...(item.onPress === undefined ? {} : { onPress: item.onPress })}
                />
              </Text>
              <Icon icon={chevronRight} size="xs" color={colors.breadcrumbSeparator} directional />
            </>
          )}
        </View>
      ))}
    </View>
  );
}

const useStyles = themed(({ space }) =>
  StyleSheet.create({
    trail: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      columnGap: space[1],
    },
    place: { flexDirection: "row", alignItems: "center", gap: space[1], flexShrink: 1 },
  }),
);
