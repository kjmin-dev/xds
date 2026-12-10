import { space } from "@acme/tokens";
import type { ReactNode } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { PartText as Text } from "./Text.tsx";

export type FormFieldProps = {
  label: string;
  description?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

const styles = StyleSheet.create({
  root: {
    gap: space[1],
  },
  disabled: {
    opacity: 0.6,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[1],
  },
});

export function FormField(props: FormFieldProps) {
  const { label, description, error, required = false, disabled = false, children, style } = props;

  return (
    <View
      pointerEvents={disabled ? "none" : "auto"}
      style={[styles.root, disabled && styles.disabled, style]}
    >
      <View style={styles.labelRow}>
        <Text variant="label">{label}</Text>
        {required ? (
          <Text variant="label" tone="danger">
            *
          </Text>
        ) : null}
      </View>
      <View>{children}</View>
      {description && !error ? (
        <Text variant="detail" tone="secondary">
          {description}
        </Text>
      ) : null}
      {error ? (
        <Text variant="detail" tone="danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
