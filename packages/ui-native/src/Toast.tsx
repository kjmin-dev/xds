import { useEffect, useEffectEvent, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Platform,
  Pressable,
  type StyleProp,
  StyleSheet,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDefaults } from "./defaults.ts";
import { settledSpring, useAnimated, useReducedMotion } from "./motion.ts";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { type Colors, themed, useColors, useTheme } from "./theme.ts";
import type { ToastTone } from "./toast-queue.ts";
import { ToneMark } from "./tone-mark.tsx";

export type { ToastTone } from "./toast-queue.ts";

export type ToastProps = {
  /** The toast does not close itself: this decides. */
  open: boolean;
  /** Called when the time is up, and after the action was chosen. */
  onClose: () => void;
  message: string;
  /**
   * What it reports: each tone but `neutral`, the default, puts its own mark before the message.
   * A screen reader reads the message alone, so say there what went wrong.
   */
  tone?: ToastTone | undefined;
  /** One thing to do about the message, such as undoing it. */
  action?: { label: string; onPress: () => void };
  /** How long the toast stays, in milliseconds. 0 keeps it until `open` is false. */
  duration?: number;
  /** Put on the toast's surface, after its own look. Where it sits and how it moves stay its own. */
  style?: StyleProp<ViewStyle>;
};

const MARK_COLOR: Record<Exclude<ToastTone, "neutral">, (colors: Colors) => string> = {
  info: (colors) => colors.toastInfo,
  success: (colors) => colors.toastSuccess,
  warning: (colors) => colors.toastWarning,
  danger: (colors) => colors.toastDanger,
};

/**
 * A short message about what just happened, which leaves on its own. It is drawn at the bottom
 * of its parent, inside the safe area: put it last in the view that fills the screen, outside
 * any SafeAreaView, which would add the same margins a second time.
 */
export function Toast({
  open,
  onClose,
  message,
  tone: givenTone,
  action,
  duration: given,
  style,
}: ToastProps) {
  const defaults = useDefaults("Toast");
  const tone = givenTone ?? defaults.tone ?? "neutral";

  const styles = useStyles();
  const { motion, space } = useTheme();
  const duration = given ?? motion.duration.toast;
  const colors = useColors();
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  // 0 is hidden, 1 shown. The toast stays mounted until the way out has played.
  const progress = useAnimated(0);
  const [mounted, setMounted] = useState(open);
  // The timer runs from when the toast opens, whatever the handler is by the time it ends.
  const close = useEffectEvent(onClose);

  useEffect(() => {
    if (open) setMounted(true);
  }, [open]);

  useEffect(() => {
    if (!mounted) return;
    if (reduced) {
      // With less motion asked for, the toast just appears.
      progress.setValue(open ? 1 : 0);
      if (!open) setMounted(false);
      return;
    }
    const animation = Animated.spring(progress, {
      toValue: open ? 1 : 0,
      ...settledSpring(motion.duration.normal),
    });
    animation.start(({ finished }) => {
      if (finished && !open) setMounted(false);
    });
    return () => animation.stop();
  }, [motion, mounted, open, progress, reduced]);

  useEffect(() => {
    if (!open || duration <= 0) return;
    const timer = setTimeout(() => close(), duration);
    return () => clearTimeout(timer);
  }, [open, duration]);

  useEffect(() => {
    // Android reads the live region below by itself; iOS has to be told.
    if (open && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(message);
  }, [open, message]);

  if (!mounted) return null;
  return (
    <Animated.View
      style={[
        styles.layer,
        {
          bottom: insets.bottom + space[4],
          // Safe-area insets are physical edges, not reading-direction start and end.
          left: insets.left + space[4],
          right: insets.right + space[4],
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [space[4], 0],
              }),
            },
          ],
        },
      ]}
    >
      <Animated.View
        role="status"
        aria-live="polite"
        style={[styles.toast, { backgroundColor: colors.toastBackground }, style]}
      >
        {tone !== "neutral" && (
          <ToneMark
            tone={tone}
            color={MARK_COLOR[tone](colors)}
            on={colors.toastBackground}
            style={styles.mark}
          />
        )}
        <Text variant="detail" tone="inherit" style={[styles.message, { color: colors.toastText }]}>
          {message}
        </Text>
        {action && (
          <Pressable
            role="button"
            onPress={() => {
              action.onPress();
              onClose();
            }}
            style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
          >
            <Text variant="label" tone="inherit" style={{ color: colors.toastAction }}>
              {action.label}
            </Text>
          </Pressable>
        )}
      </Animated.View>
    </Animated.View>
  );
}

const useStyles = themed(({ radius, shadow, space, typography, size }) => {
  const control = size.touch;
  return StyleSheet.create({
    // Spans the width so that the toast can be centered in it, and lets touches beside the toast
    // through to the screen.
    layer: {
      position: "absolute",
      alignItems: "center",
      pointerEvents: "box-none",
    },
    toast: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[3],
      maxWidth: control.toast,
      paddingVertical: space[3],
      paddingHorizontal: space[4],
      borderRadius: radius.md,
      // The token color carries the alpha.
      shadowColor: shadow.raised.color,
      shadowOffset: { width: shadow.raised.offsetX, height: shadow.raised.offsetY },
      shadowRadius: shadow.raised.blur,
      shadowOpacity: 1,
      elevation: 6,
    },
    message: {
      flexShrink: 1,
    },
    // Closer to its message than the action is.
    mark: {
      marginEnd: -space[1],
    },
    // As large as the smallest target. The margins take back what that adds, so the toast is as
    // tall as its message needs and the label ends where the padding does.
    action: {
      minWidth: control.targetMin,
      minHeight: control.targetMin,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: space[2],
      marginVertical: -(control.targetMin - typography.detail.lineHeight) / 2,
      marginEnd: -space[2],
    },
    actionPressed: {
      opacity: 0.7,
    },
  });
});
