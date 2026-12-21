import type { ReactNode } from "react";
import {
  RefreshControl,
  ScrollView,
  type StyleProp,
  StyleSheet,
  type ViewStyle,
} from "react-native";
import { useLabels } from "./labels.ts";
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
 * Native pull-to-refresh scroll container backed by React Native's `RefreshControl`.
 */
export function PullToRefresh({
  refreshing,
  label,
  children,
  onRefresh,
  style,
}: PullToRefreshProps) {
  const styles = useStyles();
  const colors = useColors();
  const labels = useLabels();
  const resolvedLabel = label ?? labels.refresh;

  return (
    <ScrollView
      nestedScrollEnabled
      aria-label={resolvedLabel}
      style={[styles.root, style]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.accentDefault}
          colors={[colors.accentDefault]}
          title={resolvedLabel}
          titleColor={colors.textSecondary}
        />
      }
    >
      {children}
    </ScrollView>
  );
}

const useStyles = themed(() =>
  StyleSheet.create({
    root: {
      width: "100%",
    },
  }),
);
