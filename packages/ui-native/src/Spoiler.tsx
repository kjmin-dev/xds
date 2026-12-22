import { type ReactNode, useState } from "react";
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { useLabels } from "./labels.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors, useTheme } from "./theme.ts";

export type SpoilerProps = {
  /** Accessible name for the spoiler region. */
  label: string;
  /** Approximate number of lines visible while collapsed. Defaults to `3`. */
  maxLines?: number;
  /** Controlled expanded state. */
  expanded?: boolean;
  /** Initial expanded state when uncontrolled. */
  defaultExpanded?: boolean;
  /** Label for the expand toggle. Falls back to `Labels.showMore`. */
  expandLabel?: string;
  /** Label for the collapse toggle. Falls back to `Labels.showLess`. */
  collapseLabel?: string;
  /** Content clipped while collapsed. */
  children: ReactNode;
  /** Called when the expanded state changes. */
  onExpandedChange?: (expanded: boolean) => void;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

/**
 * Truncates long content to a fixed height with a show-more / show-less disclosure toggle.
 */
export function Spoiler({
  label,
  maxLines = 3,
  expanded: controlledExpanded,
  defaultExpanded = false,
  expandLabel,
  collapseLabel,
  children,
  onExpandedChange,
  style,
}: SpoilerProps) {
  const styles = useStyles();
  const colors = useColors();
  const { typography } = useTheme();
  const labels = useLabels();
  const [uncontrolledExpanded, setUncontrolledExpanded] = useState(defaultExpanded);

  const isExpanded = controlledExpanded ?? uncontrolledExpanded;
  const resolvedExpand = expandLabel ?? labels.showMore;
  const resolvedCollapse = collapseLabel ?? labels.showLess;
  const collapsedHeight = Math.max(1, Math.trunc(maxLines)) * typography.body.lineHeight;

  const toggle = () => {
    const next = !isExpanded;
    if (controlledExpanded === undefined) setUncontrolledExpanded(next);
    onExpandedChange?.(next);
  };

  return (
    <View role="region" aria-label={label} style={[styles.root, style]}>
      <View
        style={[
          styles.content,
          isExpanded ? undefined : { maxHeight: collapsedHeight, overflow: "hidden" },
        ]}
      >
        {children}
      </View>
      <Pressable
        role="button"
        aria-expanded={isExpanded}
        aria-label={isExpanded ? resolvedCollapse : resolvedExpand}
        onPress={toggle}
        style={({ pressed }) => [styles.toggle, { opacity: pressed ? 0.7 : 1 }]}
      >
        <Text variant="label" tone="inherit" style={{ color: colors.textAccent }}>
          {isExpanded ? resolvedCollapse : resolvedExpand}
        </Text>
      </Pressable>
    </View>
  );
}

const useStyles = themed(({ space }) =>
  StyleSheet.create({
    root: {
      width: "100%",
      gap: space[2],
    },
    content: {
      width: "100%",
    },
    toggle: {
      alignSelf: "flex-start",
      paddingVertical: space[1],
    },
  }),
);
