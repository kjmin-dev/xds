import { bell, bookmark, heart, house, star, thumbsUp } from "@acme/tokens/icons";
import { icons } from "@acme/tokens/icons-all";
import {
  // keep-sorted start case=no ignore_prefixes=type
  Icon,
  type IconGlyph,
  type IconName,
  type IconSize,
  themed,
  // keep-sorted end
} from "@acme/ui-native";
import { StyleSheet, View } from "react-native";
import { Section, useLayout } from "./Section.tsx";

const ICON_SIZES: IconSize[] = ["xs", "sm", "md", "lg", "xl"];
/** Icons made of closed shapes, which is what `filled` is for. */
const FILLABLE_ICONS: readonly (readonly [IconName, IconGlyph])[] = [
  ["heart", heart],
  ["star", star],
  ["bookmark", bookmark],
  ["thumbs-up", thumbsUp],
  ["bell", bell],
];

export function IconsSection() {
  const layout = useLayout();
  const styles = useStyles();
  return (
    <Section title="Icons">
      <View style={layout.row}>
        {(Object.entries(icons) as [IconName, IconGlyph][]).map(([name, icon]) => (
          <Icon key={name} icon={icon} label={name} />
        ))}
      </View>
      <View style={[layout.row, styles.end]}>
        {ICON_SIZES.map((iconSize) => (
          <Icon key={iconSize} icon={house} size={iconSize} label={`house, ${iconSize}`} />
        ))}
      </View>
      <View style={layout.row}>
        {FILLABLE_ICONS.map(([name, icon]) => (
          <View key={name} style={styles.pair}>
            <Icon icon={icon} />
            <Icon icon={icon} filled label={`${name}, filled`} />
          </View>
        ))}
      </View>
    </Section>
  );
}

const useStyles = themed(({ space }) =>
  StyleSheet.create({
    end: {
      alignItems: "flex-end",
    },
    pair: {
      flexDirection: "row",
      gap: space[1],
    },
  }),
);
