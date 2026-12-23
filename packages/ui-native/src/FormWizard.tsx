import type { ReactNode } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { Button } from "./Button.tsx";
import { useLabels } from "./labels.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type FormWizardStep = {
  id: string;
  title: string;
  description?: string;
  /** The step can be passed without filling it in, and says so with `Labels.optional`. */
  optional?: boolean;
};

export type FormWizardProps = {
  /** Accessible name for the wizard region. */
  label: string;
  /** Ordered step definitions. */
  steps: readonly FormWizardStep[];
  /** Zero-based index of the active step. */
  currentStep: number;
  /** Whether the user can proceed from the current step. Defaults to `true`. */
  canAdvance?: boolean;
  /** Label for the back button. Falls back to `Labels.back`. */
  previousLabel?: string;
  /** Label for the next button. Falls back to `Labels.next`. */
  nextLabel?: string;
  /** Label for the final completion button. Falls back to `Labels.complete`. */
  completeLabel?: string;
  /** Optional summary text shown below the step content. */
  summary?: string;
  /** Active step form content. */
  children?: ReactNode;
  /** Called with the next or previous step index. */
  onStepChange?: (step: number) => void;
  /** Called when the user completes the final step. */
  onComplete?: () => void;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

function clampStep(step: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(Math.trunc(step), total - 1));
}

/**
 * Multi-step form container pairing step indicators with validation-gated Back, Next, and
 * Complete actions.
 */
export function FormWizard({
  label,
  steps,
  currentStep,
  canAdvance = true,
  previousLabel,
  nextLabel,
  completeLabel,
  summary,
  children,
  onStepChange,
  onComplete,
  style,
}: FormWizardProps) {
  const styles = useStyles();
  const colors = useColors();
  const labels = useLabels();

  const safeStep = clampStep(currentStep, steps.length);
  const activeStep = steps[safeStep];
  const isFirst = safeStep <= 0;
  const isLast = steps.length === 0 || safeStep >= steps.length - 1;
  const resolvedPrevious = previousLabel ?? labels.back;
  const resolvedNext = nextLabel ?? labels.next;
  const resolvedComplete = completeLabel ?? labels.complete;

  return (
    <View
      role="region"
      aria-label={label}
      style={[
        styles.root,
        {
          backgroundColor: colors.backgroundSurface,
          borderColor: colors.borderDefault,
        },
        style,
      ]}
    >
      {steps.length > 0 && (
        <View style={styles.header}>
          <Text variant="detail" tone="secondary">
            {labels.stepProgress
              .replace("{index}", String(safeStep + 1))
              .replace("{length}", String(steps.length))}
          </Text>
          <View style={styles.stepsRow}>
            {steps.map((step, index) => {
              const active = index === safeStep;
              const completed = index < safeStep;
              return (
                // Read as one: the number, the title, and that it is optional.
                <View key={step.id} accessible style={styles.stepChip}>
                  <View
                    style={[
                      styles.stepDot,
                      step.optional === true && styles.optional,
                      {
                        backgroundColor:
                          active || completed ? colors.accentDefault : colors.backgroundRaised,
                        borderColor:
                          active || completed ? colors.accentDefault : colors.borderDefault,
                      },
                    ]}
                  >
                    <Text
                      variant="detail"
                      tone="inherit"
                      style={{
                        color: active || completed ? colors.textOnAccent : colors.textSecondary,
                      }}
                    >
                      {index + 1}
                    </Text>
                  </View>
                  <Text
                    variant="detail"
                    tone={active ? "primary" : "secondary"}
                    numberOfLines={1}
                    style={styles.stepTitle}
                  >
                    {step.title}
                  </Text>
                  {step.optional === true && (
                    <Text variant="footnote" tone="secondary">
                      {labels.optional}
                    </Text>
                  )}
                </View>
              );
            })}
          </View>
        </View>
      )}

      {activeStep !== undefined && (
        <View style={styles.body}>
          <Text variant="title" heading>
            {activeStep.title}
          </Text>
          {activeStep.description !== undefined && (
            <Text variant="body" tone="secondary">
              {activeStep.description}
            </Text>
          )}
          {children !== undefined && <View style={styles.content}>{children}</View>}
          {summary !== undefined && (
            <View
              style={[
                styles.summary,
                { backgroundColor: colors.backgroundRaised, borderColor: colors.borderDefault },
              ]}
            >
              <Text variant="detail" tone="secondary">
                {summary}
              </Text>
            </View>
          )}
        </View>
      )}

      <View style={[styles.footer, { borderTopColor: colors.borderDefault }]}>
        <Button
          variant="secondary"
          size="md"
          label={resolvedPrevious}
          disabled={isFirst}
          onPress={() => onStepChange?.(Math.max(0, safeStep - 1))}
        />
        {isLast ? (
          <Button
            variant="primary"
            size="md"
            label={resolvedComplete}
            disabled={!canAdvance}
            onPress={() => onComplete?.()}
          />
        ) : (
          <Button
            variant="primary"
            size="md"
            label={resolvedNext}
            disabled={!canAdvance}
            onPress={() => onStepChange?.(Math.min(steps.length - 1, safeStep + 1))}
          />
        )}
      </View>
    </View>
  );
}

const useStyles = themed(({ border, radius, size, space }) =>
  StyleSheet.create({
    root: {
      width: "100%",
      borderWidth: border.width.thin,
      borderRadius: radius.lg,
      padding: space[4],
      gap: space[4],
    },
    header: {
      gap: space[2],
    },
    stepsRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: space[2],
    },
    stepChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[1],
      // One that is too wide goes to a line of its own, and there no wider than the wizard.
      maxWidth: "100%",
    },
    stepDot: {
      minWidth: size.touch.iconLg,
      minHeight: size.touch.iconLg,
      borderRadius: radius.full,
      borderWidth: border.width.thin,
      alignItems: "center",
      justifyContent: "center",
    },
    optional: {
      borderStyle: "dashed",
    },
    stepTitle: {
      flexShrink: 1,
      maxWidth: 120,
    },
    body: {
      gap: space[2],
    },
    content: {
      paddingTop: space[1],
    },
    summary: {
      borderWidth: border.width.thin,
      borderRadius: radius.md,
      padding: space[3],
    },
    footer: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: space[2],
      paddingTop: space[3],
      borderTopWidth: border.width.thin,
    },
  }),
);
