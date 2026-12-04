import {
  // keep-sorted start case=no ignore_prefixes=type
  Text,
  themed,
  useColors,
  useTheme,
  // keep-sorted end
} from "@acme/ui-native";
import { StyleSheet, View } from "react-native";
import { Section, useLayout } from "./Section.tsx";

export function SizesSection() {
  const layout = useLayout();
  const styles = useStyles();
  const { radius, size, space, typography } = useTheme();
  const colors = useColors();
  return (
    <Section title="Space, radius, size">
      <View style={layout.row}>
        {Object.entries(space)
          .sort(([, a], [, b]) => a - b)
          .map(([name, points]) => (
            <View key={name} style={styles.sample}>
              <View
                style={{ width: points, height: points, backgroundColor: colors.accentDefault }}
              />
              <Text variant="footnote" tone="secondary">
                {name.replace("_", ".")}
              </Text>
            </View>
          ))}
      </View>
      <View style={layout.row}>
        {Object.entries(radius).map(([name, points]) => (
          <View
            key={name}
            style={[styles.radius, { borderRadius: points, borderColor: colors.borderStrong }]}
          >
            <Text variant="footnote" tone="secondary">
              {name}
            </Text>
          </View>
        ))}
      </View>
      <Text variant="detail" tone="secondary">
        Body {typography.body.fontSize}/{typography.body.lineHeight}. Control heights: touch{" "}
        {size.touch.controlSm}/{size.touch.controlMd}/{size.touch.controlLg}, pointer{" "}
        {size.pointer.controlSm}/{size.pointer.controlMd}/{size.pointer.controlLg}. The mobile app
        uses the touch sizes.
      </Text>
    </Section>
  );
}

const useStyles = themed(({ space }) =>
  StyleSheet.create({
    sample: {
      alignItems: "center",
      gap: space[1],
    },
    radius: {
      width: 48,
      height: 48,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
    },
  }),
);
