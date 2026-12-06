import {
  Pressable,
  ScrollView,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import { Icon, type IconGlyph } from "./Icon.tsx";
import { themed, useColors, useTheme } from "./theme.ts";

export type TabsItem<Value extends string> = {
  value: Value;
  label: string;
  /** An icon before the label. */
  icon?: IconGlyph;
};

export type TabsProps<Value extends string> = {
  items: readonly TabsItem<Value>[];
  /** The selected tab. */
  value: Value;
  onChange: (value: Value) => void;
  /** Says what the tabs switch between, for a screen reader. */
  label: string;
  /** The tabs share the width of the row equally. */
  fullWidth?: boolean;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

/**
 * Switches between views inside one screen. It is only the row: the app shows the view that
 * matches `value`. The selected tab is underlined, so the choice does not depend on color. For
 * two to four short modes a SegmentedControl is lighter; the row of tabs scrolls sideways when
 * it does not fit.
 */
export function Tabs<Value extends string>({
  items,
  value,
  onChange,
  label,
  fullWidth = false,
  style,
}: TabsProps<Value>) {
  const styles = useStyles();
  const { typography } = useTheme();
  const colors = useColors();
  return (
    <View style={[styles.tabs, style]}>
      {/* Under the row, so that the bar of the selected tab is drawn over it. */}
      <View style={[styles.hairline, { backgroundColor: colors.tabsBorder }]} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        role="tablist"
        // ScrollView hands its props to the native view as they are, and only View, Pressable,
        // Text, TextInput and Image turn `aria-label` into the label a screen reader reads.
        accessibilityLabel={label}
        contentContainerStyle={fullWidth && styles.fill}
      >
        {items.map((item) => {
          const selected = item.value === value;
          return (
            <Pressable
              key={item.value}
              role="tab"
              aria-selected={selected}
              onPress={() => onChange(item.value)}
              style={[styles.tab, fullWidth && styles.share]}
            >
              {({ pressed }) => {
                // There is no pointer to rest on a tab here: a press gets the hover color.
                const color = selected
                  ? colors.tabsTextSelected
                  : pressed
                    ? colors.tabsTextHover
                    : colors.tabsText;
                return (
                  <>
                    {item.icon && <Icon icon={item.icon} size="sm" color={color} />}
                    <Text numberOfLines={1} style={[typography.label, { color }]}>
                      {item.label}
                    </Text>
                    {selected && (
                      <View style={[styles.indicator, { backgroundColor: colors.tabsIndicator }]} />
                    )}
                  </>
                );
              }}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const useStyles = themed(({ border, space, size }) => {
  const control = size.touch;
  return StyleSheet.create({
    tabs: {
      alignSelf: "stretch",
    },
    hairline: {
      position: "absolute",
      start: 0,
      end: 0,
      bottom: 0,
      height: border.width.thin,
    },
    // At least as wide as the row, so that tabs told to share the width have it all to share.
    fill: {
      flexGrow: 1,
    },
    tab: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: space[2],
      height: control.tab,
      minWidth: control.targetMin,
      paddingHorizontal: space[4],
    },
    share: {
      flexGrow: 1,
      flexBasis: 0,
    },
    indicator: {
      position: "absolute",
      start: 0,
      end: 0,
      bottom: 0,
      height: border.width.thick,
    },
  });
});
