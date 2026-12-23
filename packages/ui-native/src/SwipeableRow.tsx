import { type ReactNode, useRef, useState } from "react";
import {
  Animated,
  I18nManager,
  Pressable,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
} from "react-native-gesture-handler";
import { Icon, type IconGlyph } from "./Icon.tsx";
import { spring, triggerHaptic, useAnimated, useLatest, useReducedMotion } from "./motion.ts";
import { swipeButton, swipeKeeps, swipeOffset, swipeRest } from "./swipeRow.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors, useTheme } from "./theme.ts";

export type SwipeActionTone = "accent" | "danger";

export type SwipeAction = {
  id: string;
  label: string;
  /** An icon over the label. */
  icon?: IconGlyph;
  tone?: SwipeActionTone;
};

export type SwipeableRowProps = {
  /** Accessible name for the swipeable row. */
  label: string;
  /** Actions revealed when swiping from the leading edge. */
  leadingActions?: readonly SwipeAction[];
  /** Actions revealed when swiping from the trailing edge. */
  trailingActions?: readonly SwipeAction[];
  /** Row content rendered on the foreground surface. */
  children: ReactNode;
  /** Called with the invoked action's id. */
  onAction?: (id: string) => void;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

function SwipeButton({ action, onAct }: { action: SwipeAction; onAct: (id: string) => void }) {
  const styles = useStyles();
  const colors = useColors();
  const danger = action.tone === "danger";
  const color = danger ? colors.swipeDangerText : colors.swipeAccentText;
  return (
    <Pressable
      {...swipeButton(action, onAct)}
      style={[
        styles.action,
        { backgroundColor: danger ? colors.swipeDangerBg : colors.swipeAccentBg },
      ]}
    >
      {action.icon && <Icon icon={action.icon} size="md" color={color} />}
      <Text variant="label" tone="inherit" numberOfLines={1} style={{ color }}>
        {action.label}
      </Text>
    </Pressable>
  );
}

/** How far a finger goes across before the row follows it, and down before the page has it. */
const SLOP = 8;

/**
 * A row that follows a finger across it and shows actions behind it, from either side. Past half
 * their width, or on a flick, it stays open; a press on it closes it again. A screen reader
 * reaches the actions as buttons of the row, open or not.
 */
export function SwipeableRow({
  label,
  leadingActions = [],
  trailingActions = [],
  children,
  onAction,
  style,
}: SwipeableRowProps) {
  const styles = useStyles();
  const colors = useColors();
  const { motion } = useTheme();
  const reduced = useReducedMotion();
  const translateX = useAnimated(0);
  const [open, setOpen] = useState(false);
  // The offset is counted towards the reading direction, and a finger's way from the left.
  const sign = I18nManager.isRTL ? -1 : 1;
  const sides = useRef({ leading: 0, trailing: 0 });
  const drag = useRef({ rest: 0, from: 0, offset: 0 });

  const rest = (to: number, velocity: number) => {
    drag.current.rest = to;
    setOpen(to !== 0);
    if (reduced) {
      translateX.setValue(to * sign);
      return;
    }
    Animated.spring(translateX, {
      toValue: to * sign,
      ...spring(motion.spring.default),
      velocity: velocity * sign,
    }).start();
  };
  const follow = (translation: number) => {
    const kept = swipeKeeps(drag.current.offset, sides.current);
    const offset = swipeOffset(drag.current.from, translation * sign, sides.current);
    drag.current.offset = offset;
    translateX.setValue(offset * sign);
    // The finger feels where letting go changes what happens.
    if (swipeKeeps(offset, sides.current) !== kept) triggerHaptic("selection");
  };

  // The gesture's callbacks read what changes through a ref, so that a render does not make the
  // gesture again.
  const latestRef = useLatest({ rest, follow, sign });
  const pan = usePanGesture({
    activeOffsetX: [-SLOP, SLOP],
    failOffsetY: [-SLOP, SLOP],
    disableReanimated: true,
    onActivate: () => {
      const { rest: from } = drag.current;
      drag.current.from = from;
      drag.current.offset = from;
    },
    onUpdate: (event) => latestRef.current.follow(event.translationX),
    onDeactivate: (event) => {
      const { rest: settle, sign: way } = latestRef.current;
      const velocity = event.canceled ? 0 : event.velocityX * way;
      settle(swipeRest(drag.current.offset, velocity, sides.current), velocity);
    },
  });

  const act = (id: string) => {
    triggerHaptic("impactLight");
    rest(0, 0);
    onAction?.(id);
  };
  const side = (actions: readonly SwipeAction[], edge: "leading" | "trailing") => (
    <View
      style={styles.side}
      onLayout={(event) => {
        sides.current[edge] = event.nativeEvent.layout.width;
      }}
    >
      {actions.map((action) => (
        <SwipeButton key={action.id} action={action} onAct={act} />
      ))}
    </View>
  );

  return (
    // Its own root, so that an app needs none around it. Inside another it does nothing.
    <GestureHandlerRootView
      role="group"
      accessibilityLabel={label}
      style={[
        styles.root,
        { backgroundColor: colors.backgroundSurface, borderColor: colors.borderDefault },
        style,
      ]}
    >
      <GestureDetector gesture={pan}>
        <View collapsable={false}>
          <View style={[StyleSheet.absoluteFill, styles.actions]}>
            {side(leadingActions, "leading")}
            {side(trailingActions, "trailing")}
          </View>
          <Animated.View
            style={[
              styles.content,
              { backgroundColor: colors.backgroundSurface, transform: [{ translateX }] },
            ]}
          >
            {children}
            {open && (
              // A press on an open row closes it, and does not reach what the row holds.
              <Pressable
                accessible={false}
                importantForAccessibility="no"
                onPress={() => rest(0, 0)}
                style={StyleSheet.absoluteFill}
              />
            )}
          </Animated.View>
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}

const useStyles = themed(({ border, radius, size, space }) =>
  StyleSheet.create({
    root: {
      width: "100%",
      borderWidth: border.width.thin,
      borderRadius: radius.md,
      overflow: "hidden",
    },
    actions: {
      flexDirection: "row",
      justifyContent: "space-between",
    },
    side: {
      flexDirection: "row",
    },
    action: {
      minWidth: size.touch.targetMin + space[6],
      alignItems: "center",
      justifyContent: "center",
      gap: space["0_5"],
      paddingHorizontal: space[3],
    },
    content: {
      paddingHorizontal: space[4],
      paddingVertical: space[3],
    },
  }),
);
