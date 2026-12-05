import { memo, type ReactNode, useCallback } from "react";
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { GlassMaterial, type Surface } from "./Glass";
import { useLatest } from "./motion.ts";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { themed, useColors, useTheme } from "./theme.ts";

export type NavigationRailItem<Key extends string = string> = {
  key: Key;
  label: string;
  /** Drawn above the label, 24 points square, in the color it is given. */
  icon: (color: string) => ReactNode;
};

export type NavigationRailProps<Key extends string = string> = {
  items: readonly NavigationRailItem<Key>[];
  value: Key;
  onChange: (key: Key) => void;
  /** Names the navigation rail for assistive technology. */
  label?: string;
  /** Optional slot at the top of the rail, such as a brand mark or action button. */
  header?: ReactNode;
  /** Optional slot at the bottom of the rail, such as settings or an account control. */
  footer?: ReactNode;
  surface?: Surface;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

/**
 * A vertical compact navigation rail for switching between top-level destinations on tablets
 * and wide layouts. Each selected destination sits inside a pill highlight so selection does
 * not depend on color alone.
 */
export function NavigationRail<Key extends string = string>({
  items,
  value,
  onChange,
  label,
  header,
  footer,
  surface = "solid",
  style,
}: NavigationRailProps<Key>) {
  const styles = useStyles();
  const { border, radius } = useTheme();
  const colors = useColors();

  const latestRef = useLatest({ items, onChange });
  const selectAt = useCallback(
    (index: number) => {
      const item = latestRef.current.items[index];
      if (!item) return;
      latestRef.current.onChange(item.key);
    },
    [latestRef],
  );

  const content = (
    <>
      {header != null && <View style={styles.slot}>{header}</View>}
      <View role="tablist" style={styles.items}>
        {items.map((item, index) => (
          <NavigationRailTab
            key={item.key}
            index={index}
            label={item.label}
            icon={item.icon}
            selected={item.key === value}
            surface={surface}
            onSelect={selectAt}
          />
        ))}
      </View>
      {footer != null && <View style={styles.slot}>{footer}</View>}
    </>
  );

  return surface === "glass" ? (
    <GlassMaterial
      role="navigation"
      {...(label ? { "aria-label": label } : {})}
      corners={radius.lg}
      style={[styles.rail, style]}
    >
      {content}
    </GlassMaterial>
  ) : (
    <View
      role="navigation"
      {...(label ? { "aria-label": label } : {})}
      style={[
        styles.rail,
        {
          backgroundColor: colors.tabBarBackground,
          borderEndWidth: border.width.thin,
          borderEndColor: colors.tabBarBorder,
        },
        style,
      ]}
    >
      {content}
    </View>
  );
}

type NavigationRailTabProps = {
  index: number;
  label: string;
  icon: (color: string) => ReactNode;
  selected: boolean;
  surface: Surface;
  onSelect: (index: number) => void;
};

const NavigationRailTab = memo(
  ({ index, label, icon, selected, surface, onSelect }: NavigationRailTabProps) => {
    const styles = useStyles();
    const colors = useColors();
    const color = selected
      ? colors.tabBarTextSelected
      : surface === "glass"
        ? colors.glassForeground
        : colors.tabBarText;

    return (
      <Pressable
        role="tab"
        aria-label={label}
        aria-selected={selected}
        onPress={() => onSelect(index)}
        style={({ pressed }) => [
          styles.item,
          selected
            ? {
                backgroundColor: pressed
                  ? colors.accentSubtlePressed
                  : colors.tabBarSelectedBackground,
              }
            : pressed && { backgroundColor: colors.controlHover },
        ]}
      >
        <View style={styles.icon}>{icon(color)}</View>
        <Text variant="footnote" tone="inherit" numberOfLines={1} style={{ color }}>
          {label}
        </Text>
      </Pressable>
    );
  },
);

const useStyles = themed(({ radius, size, space }) => {
  const control = size.touch;
  return StyleSheet.create({
    rail: {
      minWidth: control.sidebarRail,
      alignItems: "center",
      paddingVertical: space[3],
      paddingHorizontal: space[1],
      gap: space[2],
    },
    slot: {
      alignItems: "center",
      justifyContent: "center",
    },
    items: {
      flexGrow: 1,
      alignSelf: "stretch",
      justifyContent: "center",
      gap: space[1],
    },
    item: {
      minWidth: control.targetMin,
      minHeight: control.targetMin,
      alignItems: "center",
      justifyContent: "center",
      gap: space["0_5"],
      paddingVertical: space["1_5"],
      paddingHorizontal: space[1],
      borderRadius: radius.lg,
    },
    icon: {
      width: control.iconLg,
      height: control.iconLg,
      alignItems: "center",
      justifyContent: "center",
    },
  });
});
