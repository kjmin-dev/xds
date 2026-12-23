import { type ReactNode, useEffect } from "react";
import {
  AccessibilityInfo,
  Platform,
  RefreshControl,
  ScrollView,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { useLabels } from "./labels.ts";
import { triggerHaptic } from "./motion.ts";
import { themed, useColors } from "./theme.ts";

export type PullToRefreshProps = {
  /** Whether a refresh is currently in progress. */
  refreshing: boolean;
  /** Accessible / pull-indicator label. Falls back to `Labels.refresh`. */
  label?: string;
  /** Scrollable content inside the pull-to-refresh container. */
  children: ReactNode;
  /** Called when the user pulls down to refresh. */
  onRefresh: () => void;
  /** Put on the component's root scroll view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

/**
 * A scroll view that refreshes when its content is pulled down from its top. The pull, the
 * distance that counts and the indicator are the platform's own. A screen reader has an action
 * for it at the top of the content, since it does not pass a pull on.
 */
export function PullToRefresh({
  refreshing,
  label: givenLabel,
  children,
  onRefresh,
  style,
}: PullToRefreshProps) {
  const styles = useStyles();
  const colors = useColors();
  const labels = useLabels();
  const label = givenLabel ?? labels.refresh;

  useEffect(() => {
    // The indicator turns without a word, and may be out of the screen reader's way.
    if (refreshing) AccessibilityInfo.announceForAccessibility(label);
  }, [refreshing, label]);

  const refresh = () => {
    // One that is under way is not started again.
    if (refreshing) return;
    // iOS gives its own as the pull reaches the distance that counts.
    if (Platform.OS === "android") triggerHaptic("impactLight");
    onRefresh();
  };

  return (
    <ScrollView
      nestedScrollEnabled
      style={[styles.root, style]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refresh}
          tintColor={colors.accentDefault}
          colors={[colors.accentDefault]}
          progressBackgroundColor={colors.backgroundRaised}
          title={label}
          titleColor={colors.textSecondary}
        />
      }
    >
      <View
        accessible
        role="button"
        aria-label={label}
        aria-busy={refreshing}
        // TalkBack's press, then VoiceOver's, which would else be a touch that goes through it.
        accessibilityActions={[{ name: "activate" }]}
        onAccessibilityAction={refresh}
        onAccessibilityTap={refresh}
        pointerEvents="none"
        style={styles.action}
      />
      {children}
    </ScrollView>
  );
}

const useStyles = themed(({ border }) =>
  StyleSheet.create({
    root: {
      width: "100%",
    },
    // Without a height a screen reader passes it over; it draws nothing and takes no touch.
    action: {
      position: "absolute",
      top: 0,
      start: 0,
      end: 0,
      height: border.width.thin,
    },
  }),
);
