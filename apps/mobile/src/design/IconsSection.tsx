import { icons } from "@acme/tokens";
import {
  // keep-sorted start case=no ignore_prefixes=type
  Icon,
  type IconName,
  type IconSize,
  themed,
  // keep-sorted end
} from "@acme/ui-native";
import { StyleSheet, View } from "react-native";
import { Section, useLayout } from "./Section.tsx";

const ICON_SIZES: IconSize[] = ["xs", "sm", "md", "lg", "xl"];
/** Icons made of closed shapes, which is what `filled` is for. */
const FILLABLE_ICONS: IconName[] = ["heart", "star", "bookmark", "thumbs-up", "bell"];

export function IconsSection() {
  const layout = useLayout();
  const styles = useStyles();
  return (
    <Section title="Icons">
      <View style={layout.row}>
        {(Object.keys(icons) as IconName[]).map((name) => (
          <Icon key={name} name={name} label={name} />
        ))}
      </View>
      <View style={[layout.row, styles.end]}>
        {ICON_SIZES.map((iconSize) => (
          <Icon key={iconSize} name="house" size={iconSize} label={`house, ${iconSize}`} />
        ))}
      </View>
      <View style={layout.row}>
        {FILLABLE_ICONS.map((name) => (
          <View key={name} style={styles.pair}>
            <Icon name={name} />
            <Icon name={name} filled label={`${name}, filled`} />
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
