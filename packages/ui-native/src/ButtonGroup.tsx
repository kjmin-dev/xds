import type { ReactNode } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { themed } from "./theme.ts";

export type ButtonGroupOrientation = "horizontal" | "vertical";

export type ButtonGroupProps = {
  label?: string;
  orientation?: ButtonGroupOrientation;
  attached?: boolean;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

const useStyles = themed(({ space }) =>
  StyleSheet.create({
    horizontal: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[2],
    },
    vertical: {
      flexDirection: "column",
      alignItems: "stretch",
      gap: space[2],
    },
    attached: {
      gap: 0,
    },
  }),
);

/** Groups related buttons in a row or column with shared spacing or joined edges. */
export function ButtonGroup({
  label,
  orientation = "horizontal",
  attached = false,
  children,
  style,
}: ButtonGroupProps) {
  const styles = useStyles();
  return (
    <View
      accessibilityLabel={label}
      style={[
        orientation === "vertical" ? styles.vertical : styles.horizontal,
        attached && styles.attached,
        style,
      ]}
    >
      {children}
    </View>
  );
}
