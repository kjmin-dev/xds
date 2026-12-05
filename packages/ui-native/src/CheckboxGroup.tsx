import {
  Pressable,
  type StyleProp,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import { PartText } from "./Text.tsx";
import { FieldMessage } from "./TextField.tsx";
import { themed, useColors, useControl, useTheme } from "./theme.ts";
export type CheckboxOption<Value extends string = string> = {
  value: Value;
  label: string;
  description?: string;
  disabled?: boolean;
};
export type CheckboxGroupProps<Value extends string = string> = {
  label: string;
  options: readonly CheckboxOption<Value>[];
  values: readonly Value[];
  onValuesChange: (values: Value[]) => void;
  description?: string;
  error?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};
export function CheckboxGroup<Value extends string = string>({
  label,
  options,
  values,
  onValuesChange,
  description,
  error,
  disabled = false,
  style,
}: CheckboxGroupProps<Value>) {
  const styles = useStyles();
  const { border, typography } = useTheme();
  const control = useControl();
  const colors = useColors();
  const { fontScale } = useWindowDimensions();
  // The box sits on the label's first line, which grows with the system's text size.
  const lead = Math.max(0, (typography.body.lineHeight * fontScale - control.checkbox) / 2);
  return (
    <View
      role="group"
      aria-label={label}
      aria-disabled={disabled}
      accessibilityHint={error ?? description}
      style={[styles.group, style]}
    >
      <PartText variant="label" tone={disabled ? "secondary" : "primary"}>
        {label}
      </PartText>
      <View style={styles.options}>
        {options.map((option) => {
          const checked = values.includes(option.value);
          const optionDisabled = disabled || Boolean(option.disabled);
          const fill = optionDisabled
            ? colors.checkboxDisabledBackground
            : checked
              ? colors.checkboxBackgroundChecked
              : "transparent";
          const mark = optionDisabled ? colors.checkboxDisabledMark : colors.checkboxMark;
          return (
            <Pressable
              key={option.value}
              role="checkbox"
              aria-label={
                option.description ? `${option.label}, ${option.description}` : option.label
              }
              aria-checked={checked}
              aria-disabled={optionDisabled}
              disabled={optionDisabled}
              onPress={() => {
                const selected = new Set(values);
                if (checked) selected.delete(option.value);
                else selected.add(option.value);
                onValuesChange(
                  [...new Set(options.map((item) => item.value))].filter((value) =>
                    selected.has(value),
                  ),
                );
              }}
              style={({ pressed }) => [
                styles.option,
                pressed && { backgroundColor: colors.listRowBackgroundPressed },
              ]}
            >
              <View style={styles.row}>
                <View
                  style={[
                    styles.box,
                    {
                      marginTop: lead,
                      backgroundColor: fill,
                      borderWidth: checked || optionDisabled ? 0 : border.width.thick,
                      borderColor: colors.checkboxBorder,
                    },
                  ]}
                >
                  {checked && <View style={[styles.mark, { borderColor: mark }]} />}
                </View>
                <View style={styles.text}>
                  <PartText
                    tone="inherit"
                    style={{ color: optionDisabled ? colors.textDisabled : colors.textPrimary }}
                  >
                    {option.label}
                  </PartText>
                  {option.description && (
                    <PartText
                      variant="detail"
                      tone="inherit"
                      style={{
                        color: optionDisabled ? colors.textDisabled : colors.textSecondary,
                      }}
                    >
                      {option.description}
                    </PartText>
                  )}
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>
      <FieldMessage description={description} error={error} />
    </View>
  );
}

const useStyles = themed(({ radius, size, space }) => {
  const control = size.touch;
  return StyleSheet.create({
    group: {
      alignSelf: "stretch",
      gap: space[1],
    },
    options: {
      gap: space[2],
    },
    // The whole row is the press area, at least as tall as the smallest target, so adjacent rows
    // never need overlapping hitSlop.
    option: {
      minHeight: control.targetMin,
      justifyContent: "center",
      borderRadius: radius.md,
    },
    row: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: space[2],
    },
    box: {
      width: control.checkbox,
      height: control.checkbox,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radius.sm,
    },
    mark: {
      width: control.checkbox * 0.3,
      height: control.checkbox * 0.55,
      marginTop: -control.checkbox * 0.1,
      borderRightWidth: 2,
      borderBottomWidth: 2,
      transform: [{ rotate: "45deg" }],
    },
    text: {
      flex: 1,
      gap: space["0_5"],
    },
  });
});
