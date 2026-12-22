import { check, chevronDown, chevronUp, circleX, clock } from "@acme/tokens/icons";
import { useState } from "react";
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { Icon } from "./Icon.tsx";
import { type ComponentLabels, useLabels } from "./labels.ts";
import { Spinner } from "./Spinner.tsx";
import { PartText as Text } from "./Text.tsx";
import { type Colors, themed, useColors } from "./theme.ts";

export type ToolCallStatus = "pending" | "running" | "success" | "error";

export type ToolCallProps = {
  name: string;
  status: ToolCallStatus;
  input?: string;
  output?: string;
  durationMs?: number;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  style?: StyleProp<ViewStyle>;
};

function formatDuration(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`;
}

function statusPalette(colors: Colors, status: ToolCallStatus): { bg: string; fg: string } {
  switch (status) {
    case "success":
      return { bg: colors.statusSuccessSubtle, fg: colors.statusSuccess };
    case "error":
      return { bg: colors.statusDangerSubtle, fg: colors.statusDanger };
    case "running":
      return { bg: colors.statusInfoSubtle, fg: colors.statusInfo };
    case "pending":
      return { bg: colors.badgeNeutralBackground, fg: colors.badgeNeutralText };
  }
}

function statusLabel(labels: ComponentLabels, status: ToolCallStatus): string {
  switch (status) {
    case "pending":
      return labels.statusPending;
    case "running":
      return labels.statusRunning;
    case "success":
      return labels.statusSuccess;
    case "error":
      return labels.statusError;
  }
}

const useStyles = themed(({ border, radius, space }) =>
  StyleSheet.create({
    root: {
      borderWidth: border.width.thin,
      borderRadius: radius.md,
      overflow: "hidden",
    },
    trigger: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space[2],
      paddingHorizontal: space[3],
      paddingVertical: space["2_5"],
    },
    triggerLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[2],
      flex: 1,
    },
    // A long name takes another line rather than running into the duration.
    name: {
      flexShrink: 1,
    },
    triggerRight: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[2],
    },
    badge: {
      paddingHorizontal: space[2],
      paddingVertical: space["0_5"],
      borderRadius: radius.full,
    },
    panel: {
      borderTopWidth: border.width.thin,
      padding: space[3],
      gap: space["2_5"],
    },
    section: {
      gap: space[1],
    },
    payload: {
      borderWidth: border.width.thin,
      borderRadius: radius.sm,
      padding: space[2],
    },
  }),
);

export function ToolCall({
  name,
  status,
  input,
  output,
  durationMs,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  style,
}: ToolCallProps) {
  const styles = useStyles();
  const colors = useColors();
  const labels = useLabels();
  const statusText = statusLabel(labels, status);
  const controlled = controlledOpen !== undefined;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isOpen = controlled ? Boolean(controlledOpen) : uncontrolledOpen;
  const palette = statusPalette(colors, status);
  const hasDetails = input !== undefined || output !== undefined;

  const toggle = () => {
    const next = !isOpen;
    if (!controlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.backgroundSurface,
          borderColor: colors.borderDefault,
        },
        style,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${statusText}`}
        accessibilityState={{ expanded: isOpen, busy: status === "running" }}
        onPress={toggle}
        style={styles.trigger}
      >
        <View style={styles.triggerLeft}>
          {status === "running" ? (
            <Spinner size="sm" />
          ) : status === "success" ? (
            <Icon icon={check} size="sm" color={colors.statusSuccess} />
          ) : status === "error" ? (
            <Icon icon={circleX} size="sm" color={colors.statusDanger} />
          ) : (
            <Icon icon={clock} size="sm" color={colors.textSecondary} />
          )}
          <Text variant="label" style={styles.name}>
            {name}
          </Text>
        </View>
        <View style={styles.triggerRight}>
          {durationMs !== undefined ? (
            <Text variant="footnote" tone="secondary">
              {formatDuration(durationMs)}
            </Text>
          ) : null}
          <View style={[styles.badge, { backgroundColor: palette.bg }]}>
            <Text variant="footnote" tone="inherit" style={{ color: palette.fg }}>
              {statusText}
            </Text>
          </View>
          <Icon icon={isOpen ? chevronUp : chevronDown} size="sm" color={colors.textSecondary} />
        </View>
      </Pressable>
      {isOpen && hasDetails ? (
        <View style={[styles.panel, { borderTopColor: colors.borderDefault }]}>
          {input !== undefined ? (
            <View style={styles.section}>
              <Text variant="footnote" tone="secondary">
                {labels.toolInput}
              </Text>
              <View
                style={[
                  styles.payload,
                  {
                    backgroundColor: colors.backgroundBase,
                    borderColor: colors.borderDefault,
                  },
                ]}
              >
                <Text variant="detail">{input}</Text>
              </View>
            </View>
          ) : null}
          {output !== undefined ? (
            <View style={styles.section}>
              <Text variant="footnote" tone="secondary">
                {labels.toolOutput}
              </Text>
              <View
                style={[
                  styles.payload,
                  {
                    backgroundColor: colors.backgroundBase,
                    borderColor: colors.borderDefault,
                  },
                ]}
              >
                <Text variant="detail">{output}</Text>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
