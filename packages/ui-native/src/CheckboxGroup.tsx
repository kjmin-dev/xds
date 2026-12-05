import { type StyleProp, View, type ViewStyle } from "react-native";
import { Checkbox } from "./Checkbox.tsx";
import { PartText } from "./Text.tsx";
import { FieldMessage } from "./TextField.tsx";
import { useTheme } from "./theme.ts";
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
  const { space } = useTheme();
  return (
    <View role="group" aria-label={label} style={[{ gap: space[2] }, style]}>
      <PartText variant="label" tone="primary">
        {label}
      </PartText>
      {options.map((option) => (
        <View key={option.value} style={{ gap: space[1] }}>
          <Checkbox
            label={option.label}
            checked={values.includes(option.value)}
            disabled={disabled || option.disabled}
            onChange={(checked) => {
              const selected = new Set(values);
              if (checked) selected.add(option.value);
              else selected.delete(option.value);
              onValuesChange(
                [...new Set(options.map((item) => item.value))].filter((value) =>
                  selected.has(value),
                ),
              );
            }}
          />
          {option.description && (
            <PartText variant="detail" tone="secondary">
              {option.description}
            </PartText>
          )}
        </View>
      ))}
      <FieldMessage description={description} error={error} />
    </View>
  );
}
