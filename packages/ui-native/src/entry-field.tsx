import { type ReactNode, useState } from "react";
import { type StyleProp, TextInput, type TextInputProps, View, type ViewStyle } from "react-native";
import { PartText } from "./Text.tsx";
import { FieldMessage, fieldOutline } from "./TextField.tsx";
import { useColors, useControl, useTheme } from "./theme.ts";

/** Internal native editor so composite fields preserve IME, autofill and platform selection. */
export function EntryField({
  label,
  description,
  error,
  disabled,
  leading,
  trailing,
  style,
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
  style?: StyleProp<ViewStyle>;
}) {
  const [focused, setFocused] = useState(false);
  const theme = useTheme();
  const colors = useColors();
  const control = useControl();
  const outline = fieldOutline(theme, colors, focused, error !== undefined);
  return (
    <View style={[{ gap: theme.space[1] }, style]}>
      <PartText variant="label" tone={disabled ? "secondary" : "primary"}>
        {label}
      </PartText>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          borderWidth: outline.width,
          borderColor: outline.color,
          borderRadius: theme.radius.md,
          backgroundColor: disabled ? colors.backgroundDisabled : colors.fieldBackground,
        }}
      >
        {leading}
        <TextInput
          {...input}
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
          style={{
            ...theme.typography.body,
            flex: 1,
            minWidth: 0,
            minHeight: control.controlMd,
            paddingHorizontal: theme.space[3],
            paddingVertical: theme.space[2],
            fontSize: theme.typography.body.fontSize,
            color: disabled ? colors.textDisabled : colors.fieldText,
          }}
        />
        {trailing}
      </View>
      <FieldMessage error={error} description={description} />
    </View>
  );
}
