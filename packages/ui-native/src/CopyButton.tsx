import { check, copy } from "@acme/tokens/icons";
import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  NativeModules,
  type StyleProp,
  View,
  type ViewStyle,
} from "react-native";
import { Button } from "./Button.tsx";
import { useDefaults } from "./defaults.ts";
import { useLabels } from "./labels.ts";

export type CopyButtonVariant = "secondary" | "ghost";
export type CopyButtonSize = "sm" | "md";

export type CopyButtonProps = {
  value: string;
  label?: string;
  copiedLabel?: string;
  variant?: CopyButtonVariant;
  size?: CopyButtonSize;
  disabled?: boolean;
  copiedDuration?: number;
  onCopy?: (value: string) => void;
  style?: StyleProp<ViewStyle>;
};

function writeClipboard(value: string) {
  const nav = (globalThis as { navigator?: { clipboard?: { writeText?: (t: string) => unknown } } })
    .navigator;
  if (nav?.clipboard?.writeText) {
    void nav.clipboard.writeText(value);
    return;
  }
  const modules = NativeModules as {
    Clipboard?: { setString?: (t: string) => void };
    ExpoClipboard?: { setStringAsync?: (t: string) => unknown };
  };
  if (modules.ExpoClipboard?.setStringAsync) {
    void modules.ExpoClipboard.setStringAsync(value);
  } else if (modules.Clipboard?.setString) {
    modules.Clipboard.setString(value);
  }
}

export function CopyButton(props: CopyButtonProps) {
  const defaults = useDefaults("CopyButton");
  const labels = useLabels();
  const { value, disabled = false, copiedDuration = 2000, onCopy, style } = props;
  const label = props.label ?? labels.copy;
  const copiedLabel = props.copiedLabel ?? labels.copied;
  const variant = props.variant ?? defaults.variant ?? "secondary";
  const size = props.size ?? defaults.size ?? "md";
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), copiedDuration);
    return () => clearTimeout(timer);
  }, [copied, copiedDuration]);

  const handlePress = () => {
    if (disabled) return;
    writeClipboard(value);
    setCopied(true);
    AccessibilityInfo.announceForAccessibility(copiedLabel);
    onCopy?.(value);
  };

  return (
    <View style={style}>
      <Button
        variant={variant}
        size={size}
        disabled={disabled}
        iconStart={copied ? check : copy}
        label={copied ? copiedLabel : label}
        onPress={handlePress}
      />
    </View>
  );
}
