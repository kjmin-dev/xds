import { house, menu, messageSquare, search, settings, user } from "@acme/tokens/icons";
import {
  // keep-sorted start case=no ignore_prefixes=type
  Icon,
  IconButton,
  NavigationRail,
  Text,
  themed,
  useColors,
  // keep-sorted end
} from "@acme/ui-native";
import { GlassBackdrop, GlassScene } from "@acme/ui-native/glass";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Section } from "./Section.tsx";

const DESTINATIONS = [
  {
    key: "home",
    label: "Home",
    icon: (color: string) => <Icon icon={house} size="lg" color={color} />,
  },
  {
    key: "search",
    label: "Search",
    icon: (color: string) => <Icon icon={search} size="lg" color={color} />,
  },
  {
    key: "inbox",
    label: "Inbox",
    icon: (color: string) => <Icon icon={messageSquare} size="lg" color={color} />,
  },
  {
    key: "profile",
    label: "Profile",
    icon: (color: string) => <Icon icon={user} size="lg" color={color} />,
  },
] as const;

export function NavigationRailSection() {
  const styles = useStyles();
  const colors = useColors();
  const [place, setPlace] = useState<(typeof DESTINATIONS)[number]["key"]>("home");
  const [glassPlace, setGlassPlace] = useState<(typeof DESTINATIONS)[number]["key"]>("home");
  const current = DESTINATIONS.find((item) => item.key === place) ?? DESTINATIONS[0];
  const glassCurrent = DESTINATIONS.find((item) => item.key === glassPlace) ?? DESTINATIONS[0];

  return (
    <Section title="Navigation rail">
      <View style={[styles.frame, { borderColor: colors.borderDefault }]}>
        <NavigationRail
          surface="solid"
          label="Primary navigation"
          items={DESTINATIONS}
          value={place}
          onChange={setPlace}
          header={<IconButton variant="ghost" size="sm" icon={menu} label="Menu" />}
          footer={<IconButton variant="ghost" size="sm" icon={settings} label="Settings" />}
        />
        <View style={styles.pane}>
          <Text variant="heading">{current.label}</Text>
          <Text tone="secondary">Compact vertical rail for wide layouts and tablets.</Text>
        </View>
      </View>
      <GlassScene>
        <View style={[styles.frame, styles.glassFrame, { borderColor: colors.borderDefault }]}>
          <GlassBackdrop style={StyleSheet.absoluteFill}>
            <View style={[styles.band, { backgroundColor: colors.statusInfoSubtle }]} />
            <View style={[styles.band, { backgroundColor: colors.statusSuccessSubtle }]} />
            <View style={[styles.band, { backgroundColor: colors.statusWarningSubtle }]} />
            <View style={[styles.band, { backgroundColor: colors.statusDangerSubtle }]} />
          </GlassBackdrop>
          <NavigationRail
            surface="glass"
            label="Glass navigation"
            items={DESTINATIONS}
            value={glassPlace}
            onChange={setGlassPlace}
            header={<IconButton variant="ghost" size="sm" icon={menu} label="Menu" />}
            footer={<IconButton variant="ghost" size="sm" icon={settings} label="Settings" />}
          />
          <View style={styles.pane}>
            <Text variant="heading">{glassCurrent.label}</Text>
            <Text>Glass rail floating over content.</Text>
          </View>
        </View>
      </GlassScene>
    </Section>
  );
}

const useStyles = themed(({ border, radius, space }) =>
  StyleSheet.create({
    frame: {
      flexDirection: "row",
      minHeight: 320,
      borderWidth: border.width.thin,
      borderRadius: radius.lg,
      overflow: "hidden",
    },
    glassFrame: {
      padding: space[2],
    },
    band: {
      flex: 1,
    },
    pane: {
      flex: 1,
      justifyContent: "center",
      gap: space[2],
      padding: space[4],
    },
  }),
);
