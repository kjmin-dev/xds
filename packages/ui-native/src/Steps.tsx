import { check } from "@acme/tokens/icons";
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { useDefaults } from "./defaults.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./labels.ts";
import { PartText } from "./Text.tsx";
import { themed, useColors, useTheme } from "./theme.ts";
export type StepsLayout = "horizontal" | "vertical";
export type StepItem = {
  value: string;
  label: string;
  description?: string;
  completed?: boolean;
  disabled?: boolean;
  error?: string;
};
export type StepsProps = {
  label: string;
  steps: readonly StepItem[];
  value: string | null;
  onChange?: (value: string) => void;
  layout?: StepsLayout;
  completedLabel?: string;
  style?: StyleProp<ViewStyle>;
};
export function Steps({
  label,
  steps,
  value,
  onChange,
  layout: givenLayout,
  completedLabel,
  style,
}: StepsProps) {
  if (
    new Set(steps.map((item) => item.value)).size !== steps.length ||
    (value !== null && !steps.some((item) => item.value === value))
  )
    throw new RangeError("Steps values must be unique and value must name an item or be null");
  const defaults = useDefaults("Steps");
  const labels = useLabels();
  const layout = givenLayout ?? defaults.layout ?? "horizontal";
  const styles = useStyles();
  const theme = useTheme();
  const colors = useColors();
  return (
    <View
      role="list"
      aria-label={label}
      style={[styles.list, layout === "horizontal" ? styles.horizontal : styles.vertical, style]}
    >
      {steps.map((item, index) => {
        const current = value === item.value;
        const completed = Boolean(item.completed && item.error === undefined);
        const headerContent = (
          <>
            <View
              aria-hidden
              style={[
                styles.badge,
                {
                  borderWidth: current ? theme.border.width.thick : theme.border.width.thin,
                  borderColor: current ? colors.borderFocus : colors.borderStrong,
                },
              ]}
            >
              {completed ? (
                <Icon icon={check} size="sm" color={colors.textPrimary} />
              ) : (
                <PartText variant="body" tone="primary">
                  {item.error !== undefined ? "!" : index + 1}
                </PartText>
              )}
            </View>
            <PartText
              variant="label"
              tone={item.disabled ? "secondary" : "primary"}
              style={styles.label}
            >
              {item.label}
            </PartText>
          </>
        );
        return (
          <View key={item.value} role="listitem" style={styles.item}>
            {onChange ? (
              <Pressable
                role="button"
                aria-selected={current}
                aria-disabled={item.disabled}
                disabled={item.disabled}
                onPress={() => onChange(item.value)}
                style={styles.headerInteractive}
              >
                {headerContent}
              </Pressable>
            ) : (
              <View accessible aria-selected={current} style={styles.header}>
                {headerContent}
              </View>
            )}
            {(completed || item.description || item.error !== undefined) && (
              <View style={styles.details}>
                {completed && (
                  <PartText variant="detail" tone="secondary">
                    {completedLabel ?? labels.stepCompleted}
                  </PartText>
                )}
                {item.description && (
                  <PartText variant="detail" tone="secondary">
                    {item.description}
                  </PartText>
                )}
                {item.error !== undefined && (
                  <PartText variant="detail" tone="danger">
                    {item.error}
                  </PartText>
                )}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const useStyles = themed(({ radius, size, space }) => {
  const control = size.touch;
  return StyleSheet.create({
    list: {
      gap: space[4],
    },
    horizontal: {
      flexDirection: "row",
      flexWrap: "wrap",
    },
    vertical: {
      flexDirection: "column",
      flexWrap: "nowrap",
    },
    item: {
      flexShrink: 1,
      gap: space[1],
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[2],
    },
    headerInteractive: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[2],
      minWidth: control.targetMin,
      minHeight: control.targetMin,
    },
    badge: {
      width: control.controlMd,
      height: control.controlMd,
      borderRadius: radius.full,
      alignItems: "center",
      justifyContent: "center",
    },
    label: {
      flexShrink: 1,
    },
    details: {
      paddingStart: control.controlMd + space[2],
      gap: space[1],
    },
  });
});
