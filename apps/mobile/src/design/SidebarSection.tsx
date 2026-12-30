import {
  bell,
  bookmark,
  heart,
  house,
  messageSquare,
  settings,
  sparkles,
  star,
  users,
} from "@acme/tokens/icons";
import {
  Avatar,
  Icon,
  Sidebar,
  type SidebarSection as Places,
  Text,
  themed,
  useColors,
} from "@acme/ui-native";
import { type ReactNode, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Section } from "./Section.tsx";

// Icons made of closed shapes, since the current place's icon is filled.
const PLACES: readonly Places[] = [
  {
    items: [
      { value: "home", label: "Home", icon: house },
      { value: "messages", label: "Messages", icon: messageSquare, count: 12 },
      { value: "activity", label: "Activity", icon: bell, count: 3 },
    ],
  },
  {
    title: "Library",
    items: [
      { value: "saved", label: "Saved", icon: bookmark, count: 128 },
      { value: "starred", label: "Starred", icon: star },
      { value: "liked", label: "Liked", icon: heart },
    ],
  },
  {
    title: "Workspace",
    items: [
      { value: "members", label: "Members", icon: users },
      { value: "settings", label: "Settings", icon: settings },
    ],
  },
];

/** The same places open, and collapsed to a rail of icons. */
export function SidebarSection() {
  const styles = useStyles();
  const colors = useColors();
  const [place, setPlace] = useState("home");
  const current = PLACES.flatMap(({ items }) => items).find(({ value }) => value === place);
  return (
    <Section title="Sidebar">
      {[false, true].map((collapsed) => (
        <View key={String(collapsed)} style={[styles.frame, { borderColor: colors.borderDefault }]}>
          <Sidebar
            label={collapsed ? "Workspace, collapsed" : "Workspace"}
            sections={PLACES}
            value={place}
            onChange={setPlace}
            collapsed={collapsed}
            header={
              <Edge collapsed={collapsed} name="Acme">
                <View style={[styles.mark, { backgroundColor: colors.accentDefault }]}>
                  <Icon icon={sparkles} size="sm" color={colors.textOnAccent} />
                </View>
              </Edge>
            }
            footer={
              <Edge collapsed={collapsed} name="Ada Lovelace">
                <Avatar name="Ada Lovelace" size="sm" />
              </Edge>
            }
          />
          <View style={styles.page}>
            <Text variant="heading">{current?.label}</Text>
          </View>
        </View>
      ))}
    </Section>
  );
}

/** What a sidebar has at its ends: a picture, and its name where there is room for words. */
function Edge({
  collapsed,
  name,
  children,
}: {
  collapsed: boolean;
  name: string;
  children: ReactNode;
}) {
  const styles = useStyles();
  return (
    <View style={[styles.edge, collapsed && styles.middle]}>
      {children}
      {!collapsed && <Text variant="label">{name}</Text>}
    </View>
  );
}

const useStyles = themed(({ border, radius, space }) =>
  StyleSheet.create({
    // As high as a window would make it, with a page beside it, as an app has.
    frame: {
      flexDirection: "row",
      height: 600,
      borderWidth: border.width.thin,
      borderRadius: radius.lg,
      overflow: "hidden",
    },
    page: {
      flex: 1,
      padding: space[4],
    },
    edge: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[2],
      paddingHorizontal: space[2],
      paddingVertical: space[1],
    },
    middle: {
      justifyContent: "center",
      paddingHorizontal: 0,
    },
    mark: {
      alignItems: "center",
      justifyContent: "center",
      width: space[8],
      height: space[8],
      borderRadius: radius.md,
    },
  }),
);
