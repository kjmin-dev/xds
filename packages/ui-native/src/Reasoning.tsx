import { check, chevronDown, chevronUp, sparkles } from "@acme/tokens/icons";
import { useEffect, useState } from "react";
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { countSeconds } from "./elapsed.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./labels.ts";
import { reasoningStepLabel } from "./reasoningStep.ts";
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
  /** Still thinking. Without `durationMs` it counts the seconds since this became true. */
  streaming?: boolean;
  /** How long it took, in ms, in place of its own count. */
  durationMs?: number;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  style?: StyleProp<ViewStyle>;
};

function formatDuration(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`;
}

const useStyles = themed(({ border, radius, size, space, typography }) =>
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
    // Digits of one width, so what stands beside it does not shift as it counts.
    duration: {
      fontVariant: ["tabular-nums"],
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
      width: size.touch.iconSm,
      // The step's first line, which the mark is centered on.
      height: typography.detail.lineHeight,
      alignItems: "center",
      justifyContent: "center",
    },
    dot: {
      width: space[2],
      height: space[2],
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

  const counts = streaming && durationMs === undefined;
  const [seconds, setSeconds] = useState<number>();
  useEffect(() => (counts ? countSeconds(setSeconds) : undefined), [counts]);
  const duration =
    durationMs !== undefined
      ? formatDuration(durationMs)
      : seconds === undefined
        ? undefined
        : `${seconds}s`;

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
          {duration !== undefined ? (
            <Text variant="footnote" tone="secondary" style={styles.duration}>
              {duration}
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
              <View
                key={step.id}
                accessible
                accessibilityLabel={reasoningStepLabel(step, labels)}
                style={styles.step}
              >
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
