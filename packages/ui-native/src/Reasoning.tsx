import { check, chevronDown, chevronUp, sparkles } from "@acme/tokens/icons";
import { useState } from "react";
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./labels.ts";
import { Spinner } from "./Spinner.tsx";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type ReasoningStepStatus = "pending" | "running" | "done";

export type ReasoningStep = {
  id: string;
  label: string;
  detail?: string;
  status?: ReasoningStepStatus;
};

export type ReasoningProps = {
  steps: readonly ReasoningStep[];
  title?: string;
  summary?: string;
  streaming?: boolean;
  durationMs?: number;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  style?: StyleProp<ViewStyle>;
};

function formatDuration(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`;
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
    summary: {
      paddingHorizontal: space[3],
      paddingBottom: space[2],
    },
    panel: {
      borderTopWidth: border.width.thin,
      padding: space[3],
      gap: space[2],
    },
    step: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: space[2],
    },
    marker: {
      width: 16,
      height: 18,
      alignItems: "center",
      justifyContent: "center",
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: radius.full,
    },
    stepBody: {
      flex: 1,
      gap: space["0_5"],
    },
  }),
);

export function Reasoning({
  steps,
  title: givenTitle,
  summary,
  streaming = false,
  durationMs,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  style,
}: ReasoningProps) {
  const styles = useStyles();
  const colors = useColors();
  const labels = useLabels();
  const title = givenTitle ?? labels.reasoning;
  const controlled = controlledOpen !== undefined;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isOpen = controlled ? Boolean(controlledOpen) : uncontrolledOpen;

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
        accessibilityState={{ expanded: isOpen, busy: streaming }}
        onPress={toggle}
        style={styles.trigger}
      >
        <View style={styles.triggerLeft}>
          {streaming ? (
            <Spinner size="sm" />
          ) : (
            <Icon icon={sparkles} size="sm" color={colors.textAccent} />
          )}
          <Text variant="label">{title}</Text>
          {durationMs !== undefined ? (
            <Text variant="footnote" tone="secondary">
              {formatDuration(durationMs)}
            </Text>
          ) : null}
        </View>
        <Icon icon={isOpen ? chevronUp : chevronDown} size="sm" color={colors.textSecondary} />
      </Pressable>
      {summary ? (
        <View style={styles.summary}>
          <Text variant="detail" tone="secondary">
            {summary}
          </Text>
        </View>
      ) : null}
      {isOpen ? (
        <View style={[styles.panel, { borderTopColor: colors.borderDefault }]}>
          {steps.map((step) => {
            const status = step.status ?? "done";
            return (
              <View key={step.id} style={styles.step}>
                <View style={styles.marker}>
                  {status === "done" ? (
                    <Icon icon={check} size="xs" color={colors.statusSuccess} />
                  ) : (
                    <View
                      style={[
                        styles.dot,
                        {
                          backgroundColor:
                            status === "running" ? colors.statusInfo : colors.textTertiary,
                        },
                      ]}
                    />
                  )}
                </View>
                <View style={styles.stepBody}>
                  <Text variant="detail">{step.label}</Text>
                  {step.detail ? (
                    <Text variant="footnote" tone="secondary">
                      {step.detail}
                    </Text>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
