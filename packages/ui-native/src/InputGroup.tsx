import type { ReactNode } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type InputGroupProps = {
  startAddon?: string;
  endAddon?: string;
  disabled?: boolean;
  invalid?: boolean;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

const useStyles = themed(({ border, radius, size, space }) =>
  StyleSheet.create({
    root: {
      flexDirection: "row",
      alignItems: "stretch",
      minHeight: size.touch.controlMd,
      borderWidth: border.width.thin,
      borderRadius: radius.md,
      overflow: "hidden",
    },
    addon: {
      justifyContent: "center",
      paddingHorizontal: space[3],
    },
    addonStart: {
      borderRightWidth: border.width.thin,
    },
    addonEnd: {
      borderLeftWidth: border.width.thin,
    },
    control: {
      flex: 1,
      minWidth: 0,
      justifyContent: "center",
    },
  }),
);

/** Combines an input with leading or trailing text addons inside one bordered frame. */
export function InputGroup({
  startAddon,
  endAddon,
  disabled = false,
  invalid = false,
  children,
  style,
}: InputGroupProps) {
  const styles = useStyles();
  const colors = useColors();
  const borderColor = invalid ? colors.fieldBorderInvalid : colors.fieldBorder;
  const backgroundColor = disabled ? colors.backgroundDisabled : colors.fieldBackground;

  return (
    <View style={[styles.root, { borderColor, backgroundColor }, style]}>
      {startAddon ? (
        <View
          style={[
            styles.addon,
            styles.addonStart,
            { backgroundColor: colors.controlDefault, borderRightColor: colors.borderDefault },
          ]}
        >
          <Text variant="detail" tone="secondary">
            {startAddon}
          </Text>
        </View>
      ) : null}
      <View style={styles.control}>{children}</View>
      {endAddon ? (
        <View
          style={[
            styles.addon,
            styles.addonEnd,
            { backgroundColor: colors.controlDefault, borderLeftColor: colors.borderDefault },
          ]}
        >
          <Text variant="detail" tone="secondary">
            {endAddon}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
