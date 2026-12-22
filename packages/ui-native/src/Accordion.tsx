import { chevronDown } from "@acme/tokens/icons";
import { Fragment, memo, type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import {
  Animated,
  Easing,
  Pressable,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { Icon } from "./Icon.tsx";
import { useAnimated, useLatest, useReducedMotion } from "./motion.ts";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { ContentColor, themed, useColors, useTheme } from "./theme.ts";

export type AccordionItem<Value extends string> = {
  value: Value;
  title: string;
  /** A line under the title. */
  description?: string;
  /** The body: text, or anything else. Text in it is secondary unless told otherwise. */
  content: ReactNode;
};

export type AccordionProps<Value extends string> = {
  items: readonly AccordionItem<Value>[];
  /** The values of the items that are open. The accordion holds no state: the app decides. */
  expanded: readonly Value[];
  onChange: (expanded: Value[]) => void;
  /** Lets several items be open at once. Without it, opening one closes the others. */
  multiple?: boolean;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

/**
 * Items whose bodies open and close under their titles, separated by hairlines. Pressing a
 * title row opens or closes its body, and the chevron at its end turns to say which.
 *
 * A body is drawn from the first time its item is open, and stays drawn when it closes: what is
 * in it keeps its state, and an accordion of many items costs only the ones that were opened.
 */
export function Accordion<Value extends string>({
  items,
  expanded,
  onChange,
  multiple = false,
  style,
}: AccordionProps<Value>) {
  const styles = useStyles();
  const colors = useColors();
  const expandedSet = useMemo(() => new Set(expanded), [expanded]);
  const hairline = [styles.hairline, { backgroundColor: colors.accordionBorder }];
  // One function for every item and every render, so that opening an item hands the others the
  // props they had, and they are not drawn again.
  const latestRef = useLatest({ expanded, onChange, multiple });
  const toggle = useCallback(
    (value: Value) => {
      const { expanded, onChange, multiple } = latestRef.current;
      onChange(
        expanded.includes(value)
          ? expanded.filter((other) => other !== value)
          : multiple
            ? [...expanded, value]
            : [value],
      );
    },
    [latestRef],
  );
  return (
    <View style={[styles.accordion, style]}>
      <View style={hairline} />
      {items.map((item) => (
        <Fragment key={item.value}>
          <Entry item={item} open={expandedSet.has(item.value)} onToggle={toggle} />
          <View style={hairline} />
        </Fragment>
      ))}
    </View>
  );
}

type EntryProps<Value extends string> = {
  item: AccordionItem<Value>;
  open: boolean;
  onToggle: (value: Value) => void;
};

// A component of its own, so that every item keeps its own animated values and measured height,
// and one that is drawn again only when its own item or state changes.
const Entry = memo(<Value extends string>({ item, open, onToggle }: EntryProps<Value>) => {
  const styles = useStyles();
  const { motion } = useTheme();
  const colors = useColors();
  const reduced = useReducedMotion();
  // 0 is closed, 1 open, twice: a value is driven from one thread only. The chevron turns on the
  // native one, so it keeps turning while JavaScript is busy with what the press set off. Height
  // is a layout property, which React Native animates from JavaScript.
  const turn = useAnimated(open ? 1 : 0);
  const reveal = useAnimated(open ? 1 : 0);
  // The body's own height, measured where nothing constrains it.
  const [height, setHeight] = useState(0);
  const measured = height > 0;
  // Whether the item has been open. Its body is drawn from then on.
  const [opened, setOpened] = useState(open);
  const drawn = open || opened;

  useEffect(() => {
    if (open) setOpened(true);
  }, [open]);

  useEffect(() => {
    const [x1, y1, x2, y2] = motion.easing.standard;
    const animation = Animated.timing(turn, {
      toValue: open ? 1 : 0,
      // With less motion asked for, the chevron and the body are at once where they end up.
      duration: reduced ? 0 : motion.duration.normal,
      easing: Easing.bezier(x1, y1, x2, y2),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [motion, open, reduced, turn]);

  useEffect(() => {
    // A body drawn for the first time has no height yet: it opens once it has been measured,
    // rather than toward a height of nothing.
    if (open && !measured) return;
    if (reduced) {
      reveal.setValue(open ? 1 : 0);
      return;
    }
    const [x1, y1, x2, y2] = motion.easing.standard;
    const animation = Animated.timing(reveal, {
      toValue: open ? 1 : 0,
      duration: motion.duration.normal,
      easing: Easing.bezier(x1, y1, x2, y2),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [measured, motion, open, reduced, reveal]);

  return (
    <View>
      <Pressable
        role="button"
        aria-expanded={open}
        onPress={() => onToggle(item.value)}
        style={({ pressed }) => [
          styles.header,
          pressed && { backgroundColor: colors.accordionHeaderBackgroundPressed },
        ]}
      >
        <View style={styles.titles}>
          <Text variant="body-strong">{item.title}</Text>
          {item.description && (
            <Text variant="detail" tone="secondary">
              {item.description}
            </Text>
          )}
        </View>
        <Animated.View
          style={{
            transform: [
              {
                rotate: turn.interpolate({
                  inputRange: [0, 1],
                  outputRange: ["0deg", "180deg"],
                }),
              },
            ],
          }}
        >
          <Icon icon={chevronDown} size="sm" color={colors.accordionIcon} />
        </Animated.View>
      </Pressable>
      <Animated.View
        // A closed body stays laid out, to keep its height; it is hidden from touch and from
        // screen readers.
        aria-hidden={!open}
        style={[
          styles.clip,
          {
            height: reveal.interpolate({ inputRange: [0, 1], outputRange: [0, height] }),
            pointerEvents: open ? "auto" : "none",
          },
        ]}
      >
        {drawn && (
          <View
            onLayout={(event) => {
              const next = event.nativeEvent.layout.height;
              setHeight((prev) => (Math.abs(prev - next) < 0.5 ? prev : next));
            }}
            style={styles.body}
          >
            <ContentColor value={colors.textSecondary}>
              {typeof item.content === "string" ? <Text>{item.content}</Text> : item.content}
            </ContentColor>
          </View>
        )}
      </Animated.View>
    </View>
  );
  // `memo` takes the type parameter away, and the accordion's values with it.
}) as <Value extends string>(props: EntryProps<Value>) => ReactNode;

const useStyles = themed(({ border, space, size }) => {
  const control = size.touch;
  return StyleSheet.create({
    accordion: {
      alignSelf: "stretch",
    },
    hairline: {
      height: border.width.thin,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[3],
      minHeight: control.listRow,
      paddingHorizontal: space[4],
      paddingVertical: space[2],
    },
    titles: {
      flex: 1,
      gap: space["0_5"],
    },
    clip: {
      overflow: "hidden",
    },
    // Out of the flow, so it keeps its own height while the box around it is shorter.
    body: {
      position: "absolute",
      top: 0,
      start: 0,
      end: 0,
      paddingHorizontal: space[4],
      paddingBottom: space[4],
    },
  });
});
