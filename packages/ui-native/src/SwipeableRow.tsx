import { type ReactNode, useState } from "react";
import {
  type AccessibilityActionEvent,
  Animated,
  Pressable,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import {
  settledSpring,
  triggerHaptic,
  useAnimated,
  useLatest,
  usePanHandlers,
  useReducedMotion,
} from "./motion.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors, useTheme } from "./theme.ts";

export type SwipeActionTone = "accent" | "danger";

export type SwipeAction = {
  id: string;
  label: string;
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

const ACTION_WIDTH = 84;

/**
 * Touch row that reveals leading and trailing contextual actions when swiped horizontally,
 * while also exposing the same actions to assistive technologies.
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
  const [offset, setOffset] = useState(0);

  const leadingWidth = leadingActions.length * ACTION_WIDTH;
  const trailingWidth = trailingActions.length * ACTION_WIDTH;

  const snapTo = (target: number) => {
    setOffset(target);
    if (reduced) {
      translateX.setValue(target);
      return;
    }
    Animated.spring(translateX, {
      toValue: target,
      ...settledSpring(motion.duration.normal),
    }).start();
  };

  const latestRef = useLatest({
    offset,
    leadingWidth,
    trailingWidth,
    snapTo,
  });

  const panHandlers = usePanHandlers(() => ({
    onMoveShouldSetPanResponder: (_event, gesture) =>
      Math.abs(gesture.dx) > 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
    onPanResponderMove: (_event, gesture) => {
      const { offset: currentOffset, leadingWidth: lead, trailingWidth: trail } = latestRef.current;
      const raw = currentOffset + gesture.dx;
      const clamped = Math.max(-trail, Math.min(lead, raw));
      translateX.setValue(clamped);
    },
    onPanResponderRelease: (_event, gesture) => {
      const {
        offset: currentOffset,
        leadingWidth: lead,
        trailingWidth: trail,
        snapTo: snap,
      } = latestRef.current;
      const raw = currentOffset + gesture.dx;
      if (raw > lead / 2 && lead > 0) {
        triggerHaptic("selection");
        snap(lead);
      } else if (raw < -trail / 2 && trail > 0) {
        triggerHaptic("selection");
        snap(-trail);
      } else {
        snap(0);
      }
    },
    onPanResponderTerminate: () => {
      latestRef.current.snapTo(0);
    },
  }));

  const handleAction = (id: string) => {
    triggerHaptic("impactLight");
    snapTo(0);
    onAction?.(id);
  };

  const allActions = [...leadingActions, ...trailingActions];
  const accessibilityActions = allActions.map((action) => ({
    name: action.id,
    label: action.label,
  }));

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    const id = event.nativeEvent.actionName;
    if (allActions.some((action) => action.id === id)) {
      handleAction(id);
    }
  };

  return (
    <View
      aria-label={label}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={onAccessibilityAction}
      style={[
        styles.root,
        {
          backgroundColor: colors.backgroundSurface,
          borderColor: colors.borderDefault,
        },
        style,
      ]}
    >
      <View style={[StyleSheet.absoluteFill, styles.actionsLayer]}>
        <View style={styles.side}>
          {leadingActions.map((action) => {
            const danger = action.tone === "danger";
            return (
              <Pressable
                key={action.id}
                role="button"
                aria-label={action.label}
                onPress={() => handleAction(action.id)}
                style={[
                  styles.actionButton,
                  {
                    backgroundColor: danger ? colors.swipeDangerBg : colors.swipeAccentBg,
                  },
                ]}
              >
                <Text
                  variant="label"
                  tone="inherit"
                  numberOfLines={1}
                  style={{ color: danger ? colors.swipeDangerText : colors.swipeAccentText }}
                >
                  {action.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.side}>
          {trailingActions.map((action) => {
            const danger = action.tone === "danger";
            return (
              <Pressable
                key={action.id}
                role="button"
                aria-label={action.label}
                onPress={() => handleAction(action.id)}
                style={[
                  styles.actionButton,
                  {
                    backgroundColor: danger ? colors.swipeDangerBg : colors.swipeAccentBg,
                  },
                ]}
              >
                <Text
                  variant="label"
                  tone="inherit"
                  numberOfLines={1}
                  style={{ color: danger ? colors.swipeDangerText : colors.swipeAccentText }}
                >
                  {action.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Animated.View
        {...panHandlers}
        style={[
          styles.content,
          {
            backgroundColor: colors.backgroundSurface,
            transform: [{ translateX }],
          },
        ]}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const useStyles = themed(({ border, radius, space }) =>
  StyleSheet.create({
    root: {
      width: "100%",
      borderWidth: border.width.thin,
      borderRadius: radius.md,
      overflow: "hidden",
    },
    actionsLayer: {
      flexDirection: "row",
      justifyContent: "space-between",
    },
    side: {
      flexDirection: "row",
      height: "100%",
    },
    actionButton: {
      width: ACTION_WIDTH,
      height: "100%",
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: space[2],
    },
    content: {
      paddingHorizontal: space[4],
      paddingVertical: space[3],
    },
  }),
);
