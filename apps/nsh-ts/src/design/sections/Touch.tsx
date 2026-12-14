import {
  BottomSheet,
  Button,
  IconButton,
  NavigationRail,
  TabBar,
  type TabBarItem,
  Text,
  TopBar,
} from "@acme/ui-nsh";
import { signal, View } from "nsh";
import type { JSX } from "nsh/types";
import { colors, radius, space } from "../../theme.ts";
import { SectionCard } from "../SectionCard.tsx";

const PLACES: TabBarItem[] = [
  { value: "home", label: "Home", icon: "house" },
  { value: "search", label: "Search", icon: "search" },
  { value: "alerts", label: "Alerts", icon: "bell" },
  { value: "profile", label: "Profile", icon: "user" },
];

/** A rail is as tall as its screen: here, as its destinations and its two ends. */
const RAIL_HEIGHT = 336;

// What glass shows through: a page with color in it, which a plain background would not tell
// from a solid surface.
function Page(props: { tall?: boolean; children?: JSX.Element }) {
  return (
    <View
      style={{
        padding: space[3],
        borderRadius: radius.lg,
        backgroundColor: colors().accentSubtle,
        ...(props.tall ? { height: "100%" } : { width: "100%" }),
      }}
    >
      {props.children}
    </View>
  );
}

export function Touch() {
  const tab = signal("home");
  const glassTab = signal("search");
  const rail = signal("home");
  const glassRail = signal("alerts");
  const sheet = signal(false);
  const glassSheet = signal(false);
  return (
    <SectionCard
      title="Touch navigation"
      description="TopBar, TabBar, NavigationRail, and BottomSheet, on a solid surface and on glass."
    >
      <View style={{ width: "100%", gap: space[2] }}>
        <TopBar
          title="Inbox"
          onBack={() => {}}
          trailing={<IconButton icon="search" label="Search" />}
        />
        <Page>
          <TopBar title="Glass" surface="glass" onBack={() => {}} />
        </Page>
      </View>
      <View style={{ width: "100%", gap: space[2] }}>
        <TabBar
          label="Main places"
          items={PLACES}
          value={tab()}
          onChange={(event) => tab.set(event.value)}
        />
        <Page>
          <TabBar
            label="Main places on glass"
            surface="glass"
            items={PLACES}
            value={glassTab()}
            onChange={(event) => glassTab.set(event.value)}
          />
        </Page>
      </View>
      <View style={{ flexDirection: "row", gap: space[3], height: RAIL_HEIGHT }}>
        <NavigationRail
          label="Sections"
          items={PLACES}
          value={rail()}
          onChange={(event) => rail.set(event.value)}
          header={<IconButton icon="plus" label="New" />}
          footer={<IconButton icon="settings" label="Settings" />}
        />
        <Page tall>
          <NavigationRail
            label="Sections on glass"
            surface="glass"
            items={PLACES}
            value={glassRail()}
            onChange={(event) => glassRail.set(event.value)}
          />
        </Page>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>
        <Button variant="secondary" onPress={() => sheet.set(true)}>
          Open Sheet
        </Button>
        <Button variant="ghost" onPress={() => glassSheet.set(true)}>
          Open Glass Sheet
        </Button>
      </View>
      <BottomSheet open={sheet()} title="Share" onClose={() => sheet.set(false)}>
        <Text tone="secondary">A drag down, a tap outside or Back closes the sheet.</Text>
        <Button style={{ width: "100%" }} onPress={() => sheet.set(false)}>
          Done
        </Button>
      </BottomSheet>
      <BottomSheet
        open={glassSheet()}
        title="Glass sheet"
        surface="glass"
        onClose={() => glassSheet.set(false)}
      >
        <Button style={{ width: "100%" }} onPress={() => glassSheet.set(false)}>
          Done
        </Button>
      </BottomSheet>
    </SectionCard>
  );
}
