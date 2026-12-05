import { Pressable, type StyleProp, View, type ViewStyle } from "react-native";
import { useDefaults } from "./defaults.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./labels.ts";
import { PartText } from "./Text.tsx";
import { useColors, useControl, useTheme } from "./theme.ts";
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
  const theme = useTheme();
  const colors = useColors();
  const control = useControl();
  return (
    <View
      role="list"
      aria-label={label}
      style={[
        {
          flexDirection: layout === "horizontal" ? "row" : "column",
          flexWrap: "wrap",
          gap: theme.space[4],
        },
        style,
      ]}
    >
      {steps.map((item, index) => (
        <View
          key={item.value}
          role="listitem"
          style={{ flexDirection: "row", gap: theme.space[2], flexShrink: 1 }}
        >
          <View
            aria-hidden
            style={{
              width: control.controlMd,
              height: control.controlMd,
              borderRadius: theme.radius.full,
              borderWidth:
                value === item.value ? theme.border.width.thick : theme.border.width.thin,
              borderColor: value === item.value ? colors.borderFocus : colors.borderStrong,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {item.completed && item.error === undefined ? (
              <Icon name="check" size="sm" color={colors.textPrimary} />
            ) : (
              <PartText variant="body" tone="primary">
                {item.error !== undefined ? "!" : index + 1}
              </PartText>
            )}
          </View>
          <View style={{ flexShrink: 1, gap: theme.space[1] }}>
            {onChange ? (
              <Pressable
                role="button"
                aria-current={value === item.value ? "step" : undefined}
                aria-disabled={item.disabled}
                disabled={item.disabled}
                onPress={() => onChange(item.value)}
                style={{ minHeight: control.targetMin, justifyContent: "center" }}
              >
                <PartText variant="label" tone={item.disabled ? "secondary" : "primary"}>
                  {item.label}
                </PartText>
              </Pressable>
            ) : (
              <PartText
                variant="label"
                tone="primary"
                aria-current={value === item.value ? "step" : undefined}
              >
                {item.label}
              </PartText>
            )}
            {item.completed && (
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
        </View>
      ))}
    </View>
  );
}
