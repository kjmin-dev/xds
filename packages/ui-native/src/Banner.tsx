import { x } from "@acme/tokens/icons";
import { isValidElement, type ReactNode, useEffect } from "react";
import {
  AccessibilityInfo,
  Platform,
  type StyleProp,
  StyleSheet,
  Text as NativeText,
  View,
  type ViewStyle,
} from "react-native";
import {
  type BannerTone,
  type BannerToneStyle,
  resolveBannerAppearance,
} from "./button-variants.ts";
import { Button } from "./Button.tsx";
import { useDefaults } from "./defaults.ts";
import { IconButton } from "./IconButton.tsx";
import { useLabels } from "./labels.ts";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { themed, useColors, useContrast, useScheme, useTheme } from "./theme.ts";

export {
  type BannerAppearanceSpec,
  type BannerTone,
  type BannerToneStyle,
  type CustomBannerTone,
  defineBannerTone,
  isCustomBannerTone,
} from "./button-variants.ts";

/** Each tone has its own mark, so the tone does not depend on color. */
const MARK: Record<BannerTone, string> = { info: "i", success: "✓", warning: "!", danger: "×" };

function plainText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(plainText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return plainText(node.props.children);
  return "";
}

/**
 * A message about the whole screen or a section of it. Problems (`warning`, `danger`) are
 * announced by the screen reader as soon as they appear.
 */
export function Banner({
  tone: givenTone,
  title,
  action,
  onDismiss,
  dismissLabel: givenDismissLabel,
  children,
  style,
}: {
  tone?: BannerToneStyle;
  title?: string;
  /** One thing to do about the message, as a button under it. */
  action?: { label: string; onPress: () => void };
  /**
   * Shows a close button. The banner does not hide itself: the handler decides what a
   * dismissal means.
   */
  onDismiss?: () => void;
  /** What a screen reader says for the close button: `dismiss` of `Labels`. */
  dismissLabel?: string;
  children: ReactNode;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
}) {
  const defaults = useDefaults("Banner");
  const tone = givenTone ?? defaults.tone ?? "info";
  const labels = useLabels();
  const dismissLabel = givenDismissLabel ?? labels.dismiss;

  const styles = useStyles();
  const colors = useColors();
  const theme = useTheme();
  const scheme = useScheme();
  const contrast = useContrast();
  const { base, background, text, accent, borderColor, borderWidth } = resolveBannerAppearance(
    tone,
    colors,
    theme,
    scheme,
    contrast,
  );
  const urgent = base === "danger" || base === "warning";
  const announcement = [title, plainText(children).trim()].filter(Boolean).join(". ");
  useEffect(() => {
    // Android reads the live region below by itself; iOS has to be told.
    if (urgent && announcement && Platform.OS === "ios") {
      AccessibilityInfo.announceForAccessibility(announcement);
    }
  }, [urgent, announcement]);
  return (
    <View
      {...(urgent ? { role: "alert" as const } : {})}
      aria-live={urgent ? "assertive" : "polite"}
      style={[
        [
          styles.banner,
          {
            backgroundColor: background,
            ...(borderWidth > 0 && borderColor ? { borderColor, borderWidth } : {}),
          },
        ],
        style,
      ]}
    >
      <View
        aria-hidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.mark, { backgroundColor: accent }]}
      >
        <NativeText
          allowFontScaling={false}
          aria-hidden
          importantForAccessibility="no"
          style={[styles.markText, { color: background }]}
        >
          {MARK[base]}
        </NativeText>
      </View>
      <View style={styles.content}>
        {title && (
          <Text variant="label" tone="inherit" style={{ color: text }}>
            {title}
          </Text>
        )}
        <Text variant="detail" tone="inherit" style={{ color: text }}>
          {children}
        </Text>
        {action && (
          <Button
            variant="secondary"
            size="sm"
            label={action.label}
            onPress={action.onPress}
            style={styles.action}
          />
        )}
      </View>
      {onDismiss && (
        <IconButton
          variant="ghost"
          size="sm"
          icon={x}
          label={dismissLabel}
          onPress={onDismiss}
          style={styles.dismiss}
        />
      )}
    </View>
  );
}

const useStyles = themed(({ radius, space, typography, size }) => {
  const control = size.touch;
  return StyleSheet.create({
    banner: {
      alignSelf: "stretch",
      flexDirection: "row",
      alignItems: "flex-start",
      gap: space[3],
      padding: space[3],
      borderRadius: radius.md,
    },
    mark: {
      width: control.iconMd,
      height: control.iconMd,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radius.full,
    },
    markText: {
      fontSize: typography.footnote.fontSize,
      fontFamily: typography.footnote.fontFamily,
      fontWeight: typography.footnote.fontWeight,
      lineHeight: 16,
    },
    content: {
      flex: 1,
      gap: space["0_5"],
    },
    action: {
      // As wide as its label, not as the column.
      alignSelf: "flex-start",
      // With the gap of the column, `space.2` under the message.
      marginTop: space["1_5"],
    },
    // The button is taller than a line of text. Pulled toward the corner it takes about a line's
    // room, so a banner of one line stays that tall. It stops `space.1` short of the edges, which
    // is what a small button's press area reaches past its outline.
    dismiss: {
      marginTop: -space[2],
      marginEnd: -space[2],
      marginBottom: -space[2],
    },
  });
});
