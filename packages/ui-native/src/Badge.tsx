import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { type BadgeToneStyle, resolveBadgeAppearance } from "./button-variants.ts";
import { useDefaults } from "./defaults.ts";
import { Icon, type IconGlyph } from "./Icon.tsx";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { themed, useColors, useContrast, useScheme, useTheme } from "./theme.ts";

export {
  type BadgeAppearanceSpec,
  type BadgeTone,
  type BadgeToneStyle,
  type CustomBadgeTone,
  defineBadgeTone,
  isCustomBadgeTone,
} from "./button-variants.ts";

/**
 * A short status or category. The words carry the meaning; the color only reinforces it. `dot`
 * adds a small mark for live states such as "connected", and `icon` a picture of what the
 * words say. The `overlay` tone is for a badge that sits on a picture.
 */
export function Badge({
  tone: givenTone,
  dot = false,
  icon,
  label,
  style,
}: {
  tone?: BadgeToneStyle;
  dot?: boolean;
  /** Drawn before the label, after the dot when there is one. */
  icon?: IconGlyph;
  label: string;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
}) {
  const defaults = useDefaults("Badge");
  const tone = givenTone ?? defaults.tone ?? "neutral";

  const styles = useStyles();
  const colors = useColors();
  const theme = useTheme();
  const scheme = useScheme();
  const contrast = useContrast();
  const { background, text, borderColor, borderWidth } = resolveBadgeAppearance(
    tone,
    colors,
    theme,
    scheme,
    contrast,
  );
  return (
    <View
      style={[
        [
          styles.badge,
          {
            backgroundColor: background,
            ...(borderWidth > 0 && borderColor ? { borderColor, borderWidth } : {}),
          },
        ],
        style,
      ]}
    >
      {dot && <View style={[styles.dot, { backgroundColor: text }]} />}
      {icon && <Icon icon={icon} size="xs" color={text} />}
      <Text variant="footnote" tone="inherit" numberOfLines={1} style={{ color: text }}>
        {label}
      </Text>
    </View>
  );
}

const useStyles = themed(({ radius, space, size }) => {
  const control = size.touch;
  return StyleSheet.create({
    badge: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: space["1_5"],
      minHeight: control.badge,
      paddingHorizontal: space["2_5"],
      borderRadius: radius.full,
    },
    dot: {
      width: space["1_5"],
      height: space["1_5"],
      borderRadius: radius.full,
    },
  });
});
