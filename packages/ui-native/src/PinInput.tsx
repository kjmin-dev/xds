import { useState } from "react";
import { Platform, type StyleProp, type ViewStyle } from "react-native";
import { EntryField } from "./entry-field.tsx";
export type PinInputProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  length?: number;
  type?: "numeric" | "alphanumeric";
  mask?: boolean;
  otp?: boolean;
  description?: string;
  error?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};
export function PinInput({
  label,
  value,
  onChange,
  onComplete,
  length = 6,
  type = "numeric",
  mask = false,
  otp = true,
  description,
  error,
  disabled,
  style,
}: PinInputProps) {
  if (!Number.isInteger(length) || length < 1 || length > 32)
    throw new RangeError("PinInput length must be an integer from 1 to 32");
  const [sync, setSync] = useState(0);
  return (
    <EntryField
      label={label}
      value={value}
      syncTick={sync}
      description={description}
      error={error}
      disabled={disabled}
      style={style}
      keyboardType={
        type === "numeric" ? "number-pad" : Platform.OS === "ios" ? "ascii-capable" : "default"
      }
      autoCapitalize="none"
      autoCorrect={false}
      secureTextEntry={mask}
      autoComplete={otp ? (Platform.OS === "android" ? "sms-otp" : "one-time-code") : "off"}
      textContentType={otp ? "oneTimeCode" : "none"}
      onChangeText={(text) => {
        const next = text
          .replace(type === "numeric" ? /[^0-9]/g : /[^a-zA-Z0-9]/g, "")
          .slice(0, length);
        if (next === value) {
          // Force a controlled re-render so the native TextInput drops rejected characters.
          if (text !== next) setSync((count) => count + 1);
          return;
        }
        onChange(next);
        if (next.length === length) onComplete?.(next);
      }}
    />
  );
}
