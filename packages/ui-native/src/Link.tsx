import { externalLink } from "@acme/tokens/icons";
import { useContext, useState } from "react";
import { Linking, type StyleProp, StyleSheet, Text, type TextStyle } from "react-native";
import { Icon } from "./Icon.tsx";
import { InText, themed, useColors } from "./theme.ts";

export type LinkProps = {
  /** The text of the link. It is also what a screen reader says. */
  label: string;
  /**
   * The address the link opens, handed to the system with `Linking.openURL`. Leave it out for a
   * link that only calls `onPress`.
   */
  href?: string;
  /** Called when the link is pressed, before `href` is opened. */
  onPress?: () => void;
  /**
   * Marks a link that leaves the app with the external-link icon after its text. The system
   * opens `href` in the browser or the app it belongs to either way.
   */
  external?: boolean;
  /** Shows the link in the disabled color and ignores presses. */
  disabled?: boolean;
  /** Put on the link's text, after its own style. */
  style?: StyleProp<TextStyle>;
};

/**
 * Text that takes the person somewhere: another screen, a page or a site. Inside the library's
 * `Text` it takes the type style of the sentence around it, so it can stand in a sentence; on its
 * own it is body text. It is always underlined, so it does not rest on color alone.
 */
export function Link({
  label,
  href,
  onPress,
  external = false,
  disabled = false,
  style,
}: LinkProps) {
  const styles = useStyles();
  const colors = useColors();
  const inText = useContext(InText);
  // Text has no hover on touch screens, so pressed is the only state between rest and disabled.
  const [held, setHeld] = useState(false);
  const color = disabled
    ? colors.linkDisabledText
    : held
      ? colors.linkTextPressed
      : colors.linkText;

  const press = () => {
    onPress?.();
    // An address that no app on the device opens does nothing, as a dead link does in a
    // browser; the rejection has nowhere useful to go.
    if (href) Linking.openURL(href).catch(() => {});
  };

  return (
    <Text
      role="link"
      aria-disabled={disabled}
      {...(disabled
        ? {}
        : {
            onPress: press,
            onPressIn: () => setHeld(true),
            onPressOut: () => setHeld(false),
          })}
      // iOS greys a pressed nested text by default; the pressed color already shows the press.
      suppressHighlighting
      // Android has no equivalent yet.
      lineBreakStrategyIOS="hangul-word"
      style={[inText ? null : styles.body, { color }, style]}
    >
      {/* The underline is on the label alone, so it stops at the last word. */}
      <Text style={styles.label}>{label}</Text>
      {external ? (
        <>
          {/* A space that does not break keeps the icon on the line of the last word. */}
          {"\u00A0"}
          <Icon icon={externalLink} size="sm" color={color} />
        </>
      ) : null}
    </Text>
  );
}

const useStyles = themed(({ typography }) =>
  StyleSheet.create({
    body: typography.body,
    label: { textDecorationLine: "underline" },
  }),
);
