import type { IconGlyph } from "@acme/tokens/icons";
import { memo, type ReactNode, useCallback, useContext, useLayoutEffect } from "react";
import {
  Pressable,
  ScrollView,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { Icon } from "./Icon.tsx";
import { useLatest } from "./motion.ts";
import { ShellSlotContext } from "./shellSlot.ts";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { themed, useColors, useControl } from "./theme.ts";

export type SidebarItem<Value extends string = string> = {
  value: Value;
  label: string;
  /** One made of closed shapes: it is drawn filled for the current place. */
  icon: IconGlyph;
  /** How many things the place holds, at the end of the row. Zero or less shows none. */
  count?: number;
};

export type SidebarSection<Value extends string = string> = {
  /** Shown above the items; a hairline takes its place while the sidebar is collapsed. */
  title?: string;
  items: readonly SidebarItem<Value>[];
};

export type SidebarProps<Value extends string = string> = {
  sections: readonly SidebarSection<Value>[];
  /** The current place. */
  value: Value;
  onChange: (value: Value) => void;
  /** Names the navigation for assistive technology, such as "Main". */
  label: string;
  /** Icons alone, as narrow as a rail. The app decides when, and holds the state. */
  collapsed?: boolean;
  /** At the top, such as the app's name. It has to fit the rail itself while collapsed. */
  header?: ReactNode;
  /** At the bottom, such as an account row. It has to fit the rail itself while collapsed. */
  footer?: ReactNode;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

// How many things a place holds, not how many are waiting, so it is a number and no red badge.
const MAX_COUNT = 99;

/**
 * The top-level places of an app beside its content, where a tablet or an unfolded screen has the
 * room. The current one is tinted, its title heavier and its icon filled, so the place does not
 * depend on the tint alone. The places scroll when there are more than fit; the header and the
 * footer stay.
 *
 * Give it to the `sidebar` of an AppShell, which draws it beside the content of an expanded shell
 * and in the drawer of a compact one, or give it a height of its own.
 */
export function Sidebar<Value extends string = string>({
  sections,
  value,
  onChange,
  label,
  collapsed = false,
  header,
  footer,
  style,
}: SidebarProps<Value>) {
  const styles = useStyles();
  const colors = useColors();
  const control = useControl();
  const slot = useContext(ShellSlotContext);
  const width = collapsed ? control.sidebarRail : control.sidebar;
  const latestRef = useLatest(onChange);
  const select = useCallback((next: string) => latestRef.current(next as Value), [latestRef]);

  // Before the frame is drawn, so that the content beside a sidebar that collapses never jumps.
  useLayoutEffect(() => {
    if (!slot) return;
    slot.fit(width);
    return () => slot.fit(undefined);
  }, [slot, width]);

  return (
    <View
      role="navigation"
      aria-label={label}
      style={[
        styles.sidebar,
        slot ? styles.inShell : { width },
        // The drawer has a surface, an edge and a padding, and the slot beside the content an edge.
        slot?.place === "drawer"
          ? collapsed && { width, alignSelf: "flex-start" }
          : [styles.surface, { backgroundColor: colors.sidebarBackground }],
        !slot && [styles.edge, { borderEndColor: colors.sidebarBorder }],
        style,
      ]}
    >
      {header != null && <View>{header}</View>}
      <ScrollView nestedScrollEnabled style={styles.places}>
        {sections.map((section, index) => (
          // A section has nothing but its position to tell it apart: titles are optional.
          <View key={index} style={index > 0 && (collapsed ? styles.nextIcons : styles.next)}>
            {collapsed
              ? index > 0 && (
                  <View style={[styles.rule, { backgroundColor: colors.sidebarBorder }]} />
                )
              : section.title && (
                  <Text
                    variant="footnote"
                    heading
                    style={[styles.title, { color: colors.sidebarSectionTitle }]}
                  >
                    {section.title}
                  </Text>
                )}
            {section.items.map((item) => (
              <SidebarPlace
                key={item.value}
                value={item.value}
                label={item.label}
                icon={item.icon}
                count={item.count}
                selected={item.value === value}
                collapsed={collapsed}
                onSelect={select}
              />
            ))}
          </View>
        ))}
      </ScrollView>
      {footer != null && <View>{footer}</View>}
    </View>
  );
}

type SidebarPlaceProps = {
  value: string;
  label: string;
  icon: IconGlyph;
  count: number | undefined;
  selected: boolean;
  collapsed: boolean;
  onSelect: (value: string) => void;
};

const SidebarPlace = memo(
  ({ value, label, icon, count = 0, selected, collapsed, onSelect }: SidebarPlaceProps) => {
    const styles = useStyles();
    const colors = useColors();
    // The rail has no room for the count, and says no more than it shows.
    const more = count > MAX_COUNT ? "+" : "";
    const shown = collapsed || count <= 0 ? undefined : `${Math.min(count, MAX_COUNT)}${more}`;
    return (
      <Pressable
        role="button"
        aria-label={shown === undefined ? label : `${label}, ${shown}`}
        aria-selected={selected}
        onPress={() => onSelect(value)}
        style={({ pressed }) => [
          styles.place,
          collapsed ? styles.icon : styles.row,
          selected
            ? {
                backgroundColor: pressed
                  ? colors.listRowBackgroundSelectedHover
                  : colors.listRowBackgroundSelected,
              }
            : pressed && { backgroundColor: colors.listRowBackgroundPressed },
        ]}
      >
        <Icon
          icon={icon}
          size="md"
          filled={selected}
          color={selected ? colors.textPrimary : colors.textSecondary}
        />
        {!collapsed && (
          <Text variant={selected ? "body-strong" : "body"} tone="primary" style={styles.label}>
            {label}
          </Text>
        )}
        {shown !== undefined && (
          <Text variant="detail" tone="secondary" style={styles.count}>
            {shown}
          </Text>
        )}
      </Pressable>
    );
  },
);

const useStyles = themed(({ border, radius, size, space }) =>
  StyleSheet.create({
    sidebar: {
      gap: space[2],
    },
    surface: {
      padding: space[2],
    },
    edge: {
      borderEndWidth: border.width.thin,
    },
    // The shell's slot has a width, and its height once the shell has one.
    inShell: {
      flexGrow: 1,
      flexShrink: 1,
    },
    places: {
      flexGrow: 1,
      flexShrink: 1,
    },
    next: {
      marginTop: space[4],
    },
    nextIcons: {
      marginTop: space[2],
    },
    rule: {
      height: border.width.thin,
      marginHorizontal: space[2],
      marginBottom: space[2],
    },
    title: {
      paddingHorizontal: space[2],
      paddingBottom: space[1],
    },
    place: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: size.touch.targetMin,
      borderRadius: radius.md,
    },
    row: {
      gap: space[3],
      paddingHorizontal: space[4],
      paddingVertical: space[1],
    },
    icon: {
      justifyContent: "center",
    },
    label: {
      flex: 1,
    },
    count: {
      fontVariant: ["tabular-nums"],
    },
  }),
);
