import { Modal, Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "./Button.tsx";
import { useLabels } from "./labels.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors, useTheme } from "./theme.ts";

export type TourStep = {
  id: string;
  title: string;
  description: string;
};

export type TourProps = {
  /** Whether the guided tour overlay is open. */
  open: boolean;
  /** Ordered walkthrough steps. */
  steps: readonly TourStep[];
  /** Zero-based active step index. */
  currentStep?: number;
  /** Label for the skip button. Falls back to `Labels.skip`. */
  skipLabel?: string;
  /** Label for the previous-step button. Falls back to `Labels.back`. */
  previousLabel?: string;
  /** Label for the next-step button. Defaults to `"Next"`. */
  nextLabel?: string;
  /** Label for the final completion button. Falls back to `Labels.finish`. */
  finishLabel?: string;
  /** Called when navigating between steps. */
  onStepChange?: (step: number) => void;
  /** Called when the tour is opened or dismissed. */
  onOpenChange?: (open: boolean) => void;
  /** Called when the user finishes the final step. */
  onComplete?: () => void;
  /** Put on the tour card surface, after its own style. */
  style?: StyleProp<ViewStyle>;
};

function clampStep(step: number | undefined, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(Math.trunc(step ?? 0), total - 1));
}

/**
 * Step-by-step coachmark walkthrough dialog guiding users through key features.
 */
export function Tour({
  open,
  steps,
  currentStep,
  skipLabel,
  previousLabel,
  nextLabel,
  finishLabel,
  onStepChange,
  onOpenChange,
  onComplete,
  style,
}: TourProps) {
  const styles = useStyles();
  const colors = useColors();
  const { space } = useTheme();
  const labels = useLabels();
  const insets = useSafeAreaInsets();

  if (!open || steps.length === 0) return null;

  const safeStep = clampStep(currentStep, steps.length);
  const step = steps[safeStep];
  if (!step) return null;

  const isFirst = safeStep <= 0;
  const isLast = safeStep >= steps.length - 1;
  const resolvedSkip = skipLabel ?? labels.skip;
  const resolvedPrevious = previousLabel ?? labels.back;
  const resolvedNext = nextLabel ?? "Next";
  const resolvedFinish = finishLabel ?? labels.finish;

  const dismiss = () => onOpenChange?.(false);

  return (
    <Modal transparent statusBarTranslucent animationType="fade" onRequestClose={dismiss}>
      <View
        style={[
          styles.screen,
          {
            paddingTop: insets.top + space[4],
            paddingBottom: insets.bottom + space[4],
            paddingLeft: insets.left + space[4],
            paddingRight: insets.right + space[4],
          },
        ]}
      >
        <Pressable
          accessible={false}
          importantForAccessibility="no"
          onPress={dismiss}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
        />
        <View
          role="dialog"
          aria-modal
          accessibilityViewIsModal
          aria-label={step.title}
          onAccessibilityEscape={dismiss}
          style={[
            styles.card,
            {
              backgroundColor: colors.tourBackground,
              borderColor: colors.tourBorder,
            },
            style,
          ]}
        >
          <View style={styles.header}>
            <Text
              variant="title"
              tone="inherit"
              heading
              style={[styles.title, { color: colors.tourText }]}
            >
              {step.title}
            </Text>
            <Text variant="detail" tone="secondary">
              {safeStep + 1} / {steps.length}
            </Text>
          </View>
          <Text variant="body" tone="inherit" style={{ color: colors.tourText }}>
            {step.description}
          </Text>
          <View style={styles.footer}>
            <Button variant="ghost" size="sm" label={resolvedSkip} onPress={dismiss} />
            <View style={styles.nav}>
              {!isFirst && (
                <Button
                  variant="secondary"
                  size="sm"
                  label={resolvedPrevious}
                  onPress={() => onStepChange?.(Math.max(0, safeStep - 1))}
                />
              )}
              {isLast ? (
                <Button
                  variant="primary"
                  size="sm"
                  label={resolvedFinish}
                  onPress={() => {
                    onComplete?.();
                    onOpenChange?.(false);
                  }}
                />
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  label={resolvedNext}
                  onPress={() => onStepChange?.(Math.min(steps.length - 1, safeStep + 1))}
                />
              )}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = themed(({ border, radius, shadow, space }) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    card: {
      width: "100%",
      maxWidth: 360,
      borderWidth: border.width.thin,
      borderRadius: radius.lg,
      padding: space[5],
      gap: space[3],
      shadowColor: shadow.overlay.color,
      shadowOffset: { width: shadow.overlay.offsetX, height: shadow.overlay.offsetY },
      shadowRadius: shadow.overlay.blur,
      shadowOpacity: 1,
      elevation: 12,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space[2],
    },
    title: {
      flex: 1,
    },
    footer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space[2],
      paddingTop: space[2],
    },
    nav: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[2],
    },
  }),
);
