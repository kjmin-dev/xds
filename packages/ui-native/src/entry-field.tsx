import { type ReactNode, useState } from "react";
import {
  type StyleProp,
  StyleSheet,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
} from "react-native";
import { PartText } from "./Text.tsx";
import { FieldMessage, fieldOutline } from "./TextField.tsx";
import { themed, useColors, useControl, useTheme } from "./theme.ts";

/** Internal native editor so composite fields preserve IME, autofill and platform selection. */
export function EntryField({
  label,
  description,
  error,
  disabled,
  leading,
  trailing,
  syncTick,
  style,
  value,
  onBlur,
  onFocus,
  ...input
}: TextInputProps & {
  label: string;
  description?: string;
  error?: string;
  disabled?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
  syncTick?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [focused, setFocused] = useState(false);
  const styles = useStyles();
  const theme = useTheme();
  const colors = useColors();
  const control = useControl();
  const {
    width: outline,
    color: outlineColor,
    edge,
  } = fieldOutline(theme, colors, focused, error !== undefined);
  const inner = control.controlMd - 2 * outline;
  return (
    <View style={[styles.field, style]}>
      <PartText variant="label" tone={disabled ? "secondary" : "primary"}>
        {label}
      </PartText>
      <View
        style={[
          styles.box,
          {
            borderWidth: outline,
            borderColor: outlineColor,
            backgroundColor: disabled ? colors.backgroundDisabled : colors.fieldBackground,
            paddingStart: leading ? edge : 0,
            paddingEnd: trailing ? edge : 0,
          },
        ]}
      >
        {leading && <View style={[styles.slot, { height: inner }]}>{leading}</View>}
        <TextInput
          {...input}
          value={syncTick === -1 ? "" : value}
          aria-label={label}
          aria-invalid={error !== undefined}
          accessibilityHint={error ?? description}
          editable={!disabled}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            {
              minHeight: inner,
              paddingStart: leading ? theme.space[2] : edge,
              paddingEnd: trailing ? theme.space[2] : edge,
              color: disabled ? colors.textDisabled : colors.fieldText,
            },
          ]}
        />
        {trailing && <View style={[styles.slot, { height: inner }]}>{trailing}</View>}
      </View>
      <FieldMessage error={error} description={description} />
    </View>
  );
}

const useStyles = themed(({ radius, space, typography }) =>
  StyleSheet.create({
    field: {
      alignSelf: "stretch",
      gap: space[1],
    },
    box: {
      flexDirection: "row",
      alignItems: "center",
      borderRadius: radius.md,
    },
    slot: {
      justifyContent: "center",
    },
    input: {
      flex: 1,
      minWidth: 0,
      // No line height: iOS centers single-line input text on its own, and a line height
      // pushes it off center.
      fontSize: typography.body.fontSize,
      fontFamily: typography.body.fontFamily,
    },
  }),
);
