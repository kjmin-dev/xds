import type { ReactNode } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type FieldsetProps = {
  legend: string;
  description?: string;
  error?: string;
  disabled?: boolean;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

const useStyles = themed(({ border, radius, space }) =>
  StyleSheet.create({
    root: {
      gap: space[3],
      padding: space[4],
      borderWidth: border.width.thin,
      borderRadius: radius.md,
    },
    disabled: {
      opacity: 0.6,
    },
    body: {
      gap: space[3],
    },
  }),
);

export function Fieldset(props: FieldsetProps) {
  const styles = useStyles();
  const colors = useColors();
  const { legend, description, error, disabled = false, children, style } = props;

  return (
    <View
      accessible={false}
      pointerEvents={disabled ? "none" : "auto"}
      style={[
        styles.root,
        { borderColor: error ? colors.fieldBorderInvalid : colors.borderDefault },
        disabled && styles.disabled,
        style,
      ]}
    >
      <Text variant="body-strong">{legend}</Text>
      {description ? (
        <Text variant="detail" tone="secondary">
          {description}
        </Text>
      ) : null}
      <View style={styles.body}>{children}</View>
      {error ? (
        <Text variant="detail" tone="danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
