import { type StyleProp, StyleSheet, Text as NativeText, View, type ViewStyle } from "react-native";
import type { BannerTone } from "./button-variants.ts";
import { themed } from "./theme.ts";

/** Each tone has its own mark, so the tone does not depend on color. */
const MARK: Record<BannerTone, string> = { info: "i", success: "✓", warning: "!", danger: "×" };

/**
 * What a Banner and a Toast put before their message for its tone. It is not read: the message
 * says what happened.
 */
export function ToneMark({
  tone,
  color,
  on,
  style,
}: {
  tone: BannerTone;
  color: string;
  /** The color of the surface the mark is on, which its sign lets through. */
  on: string;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  return (
    <View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.mark, { backgroundColor: color }, style]}
    >
      <NativeText
        allowFontScaling={false}
        aria-hidden
        importantForAccessibility="no"
        style={[styles.sign, { color: on }]}
      >
        {MARK[tone]}
      </NativeText>
    </View>
  );
}

const useStyles = themed(({ radius, typography, size }) => {
  const control = size.touch;
  return StyleSheet.create({
    mark: {
      width: control.iconMd,
      height: control.iconMd,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radius.full,
    },
    sign: {
      fontSize: typography.footnote.fontSize,
      fontFamily: typography.footnote.fontFamily,
      fontWeight: typography.footnote.fontWeight,
      lineHeight: 16,
    },
  });
});
