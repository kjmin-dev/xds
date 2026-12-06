import { house, search, user } from "@acme/tokens/icons";
import {
  // keep-sorted start case=no ignore_prefixes=type
  Breadcrumb,
  Button,
  Icon,
  Pagination,
  TabBar,
  themed,
  TopBar,
  useColors,
  // keep-sorted end
} from "@acme/ui-native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Section } from "./Section.tsx";

const TABS = [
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
    key: "profile",
    label: "Profile",
    icon: (color: string) => <Icon icon={user} size="lg" color={color} />,
  },
] as const;

/** The bottom sheet is the screen's, as `?sheet=1` opens it whichever section is shown. */
export function NavigationSection({ onOpenSheet }: { onOpenSheet: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const [results, setResults] = useState(4);
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("home");
  return (
    <Section title="Navigation">
      <View style={[styles.frame, { borderColor: colors.borderDefault }]}>
        <TopBar
          title="Settings"
          onBack={() => {}}
          trailing={<Button variant="ghost" size="sm" label="Edit" />}
        />
        <View style={styles.frameBody}>
          <Button label="Open a bottom sheet" onPress={() => onOpenSheet()} />
        </View>
        <View style={styles.frameBar}>
          <TabBar items={TABS} value={tab} onChange={setTab} />
        </View>
      </View>
      <Breadcrumb
        items={[
          { label: "Home", onPress: () => {} },
          { label: "Projects", onPress: () => {} },
          { label: "Website redesign" },
        ]}
      />
      <View style={styles.narrow}>
        <Breadcrumb
          items={[
            { label: "Home", onPress: () => {} },
            { label: "Settings", onPress: () => {} },
            { label: "Notifications", onPress: () => {} },
            { label: "Email and messages" },
          ]}
        />
      </View>
      <Pagination count={12} value={results} onChange={setResults} />
      <Pagination count={12} value={11} onChange={() => {}} />
      <Pagination count={3} value={1} onChange={() => {}} />
    </Section>
  );
}

const useStyles = themed(({ radius, space }) =>
  StyleSheet.create({
    // A small stand-in for a screen, to show the bars where they belong.
    frame: {
      borderWidth: 1,
      borderRadius: radius.lg,
      overflow: "hidden",
    },
    // The tab bar floats: it keeps a margin from the edges of the screen.
    frameBar: {
      paddingHorizontal: space[4],
      paddingBottom: space[4],
    },
    frameBody: {
      alignItems: "center",
      padding: space[6],
    },
    // Narrower than the trail it holds, so that the trail wraps between places.
    narrow: { maxWidth: 224 },
  }),
);
