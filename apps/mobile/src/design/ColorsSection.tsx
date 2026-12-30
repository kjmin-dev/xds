import { colors as defaultColors } from "@acme/tokens";
import {
  // keep-sorted start case=no ignore_prefixes=type
  Text,
  themed,
  useColors,
  // keep-sorted end
} from "@acme/ui-native";
import { StyleSheet, View } from "react-native";
import { Section } from "./Section.tsx";

const kebab = (name: string) => name.replace(/[A-Z0-9]+/g, (match) => `-${match.toLowerCase()}`);

/**
 * The groups of the component colors, which the components that use them show: a color whose
 * name starts with one of them is left out of the semantic colors.
 */
const COMPONENT_COLORS = [
  // keep-sorted start
  "accordion",
  "avatar",
  "badge",
  "banner",
  "breadcrumb",
  "button",
  "card",
  "carousel",
  "checkbox",
  "chip",
  "code-block",
  "color",
  "datePicker",
  "dialog",
  "emptyState",
  "field",
  "kbd",
  "link",
  "listRow",
  "menu",
  "pagination",
  "popover",
  "progress",
  "radio",
  "rating",
  "segmented",
  "sheet",
  "sidebar",
  "skeleton",
  "slider",
  "splitter",
  "switch",
  "tabBar",
  "tabs",
  "thumbnail",
  "toast",
  "tooltip",
  "topBar",
  "tree",
  // keep-sorted end
];

// Every theme names the same colors; the values shown come from the theme in effect.
const COLOR_NAMES = (
  Object.keys(defaultColors.light) as (keyof typeof defaultColors.light)[]
).filter((name) => !COMPONENT_COLORS.some((group) => name.startsWith(group)));

export function ColorsSection() {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Section title="Colors">
      <View style={styles.swatches}>
        {COLOR_NAMES.map((name) => (
          <View key={name} style={styles.swatch}>
            <View
              style={[
                styles.chip,
                { backgroundColor: colors[name], borderColor: colors.borderDefault },
              ]}
            />
            <Text variant="footnote" tone="secondary" style={styles.swatchName}>
              {kebab(name)}
            </Text>
          </View>
        ))}
      </View>
    </Section>
  );
}

const useStyles = themed(({ radius, space }) =>
  StyleSheet.create({
    swatches: {
      flexDirection: "row",
      flexWrap: "wrap",
      rowGap: space[2],
    },
    swatch: {
      width: "50%",
      flexDirection: "row",
      alignItems: "center",
      gap: space[2],
    },
    swatchName: {
      flex: 1,
    },
    chip: {
      width: 28,
      height: 28,
      borderWidth: 1,
      borderRadius: radius.sm,
    },
  }),
);
