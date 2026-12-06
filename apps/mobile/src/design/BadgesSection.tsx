import { bell, check, clock, mail, shoppingCart, star } from "@acme/tokens/icons";
import {
  // keep-sorted start case=no ignore_prefixes=type
  Avatar,
  Badge,
  type BadgeTone,
  Button,
  CountBadge,
  Icon,
  themed,
  useColors,
  useTheme,
  // keep-sorted end
} from "@acme/ui-native";
import { StyleSheet, View } from "react-native";
import { Section, useLayout } from "./Section.tsx";

// `overlay` is not in the row of tones: it is made for pictures and is shown on blocks below.
const BADGE_TONES: BadgeTone[] = ["neutral", "accent", "success", "warning", "danger"];

export function BadgesSection() {
  const layout = useLayout();
  const styles = useStyles();
  const { colors: tokenColors } = useTheme();
  const colors = useColors();
  return (
    <Section title="Badges">
      <View style={layout.row}>
        {BADGE_TONES.map((tone) => (
          <Badge key={tone} tone={tone} label={tone} />
        ))}
      </View>
      <View style={layout.row}>
        <Badge tone="success" label="Online" dot />
        <Badge tone="warning" label="Connecting" dot />
        <Badge tone="danger" label="Offline" dot />
      </View>
      <View style={layout.row}>
        <Badge tone="success" icon={check} label="Verified" />
        <Badge tone="accent" icon={star} label="Featured" />
        <Badge tone="warning" icon={clock} label="Pending" dot />
      </View>
      {/* The overlay tone is the same in both modes, so it is shown on the darkest and on the
          lightest page color, whichever mode the preview is in. */}
      <View style={layout.row}>
        <View style={[styles.block, { backgroundColor: tokenColors.dark.backgroundBase }]}>
          <Badge tone="overlay" label="overlay" />
          <Badge tone="overlay" icon={clock} label="3:24" />
        </View>
        <View
          style={[
            styles.block,
            {
              backgroundColor: tokenColors.light.backgroundBase,
              borderColor: colors.borderDefault,
            },
          ]}
        >
          <Badge tone="overlay" label="overlay" />
          <Badge tone="overlay" icon={clock} label="3:24" />
        </View>
      </View>
      <View style={layout.row}>
        <CountBadge count={3} />
        <CountBadge count={120} />
        <CountBadge count={3} label="3 unread notifications">
          <Icon icon={bell} size="lg" />
        </CountBadge>
        <CountBadge count={120} label="More than 99 messages">
          <Avatar name="Ada Lovelace" size="lg" />
        </CountBadge>
        <CountBadge count={2} label="2 items in the cart">
          <Button iconStart={shoppingCart} label="Cart" />
        </CountBadge>
        {/* Nothing to count: the icon is drawn alone. */}
        <CountBadge count={0}>
          <Icon icon={mail} size="lg" />
        </CountBadge>
      </View>
    </Section>
  );
}

const useStyles = themed(({ border, radius, space }) =>
  StyleSheet.create({
    // Stands in for a picture under an overlay badge.
    block: {
      flexDirection: "row",
      gap: space[2],
      padding: space[3],
      borderWidth: border.width.thin,
      borderColor: "transparent",
      borderRadius: radius.md,
    },
  }),
);
