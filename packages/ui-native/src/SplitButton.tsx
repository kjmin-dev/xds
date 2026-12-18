import { chevronDown } from "@acme/tokens/icons";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { Button } from "./Button.tsx";
import { useDefaults } from "./defaults.ts";
import { useLabels } from "./labels.ts";
import { Menu } from "./Menu.tsx";
import { themed } from "./theme.ts";

export type SplitButtonVariant = "primary" | "secondary";
export type SplitButtonSize = "sm" | "md" | "lg";

export type SplitButtonItem = {
  id: string;
  label: string;
  disabled?: boolean;
  danger?: boolean;
};

export type SplitButtonProps = {
  label: string;
  items: readonly SplitButtonItem[];
  variant?: SplitButtonVariant;
  size?: SplitButtonSize;
  disabled?: boolean;
  menuLabel?: string;
  onPress?: () => void;
  onSelect?: (id: string) => void;
  style?: StyleProp<ViewStyle>;
};

const useStyles = themed(({ border }) =>
  StyleSheet.create({
    root: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
    },
    action: {
      borderTopRightRadius: 0,
      borderBottomRightRadius: 0,
    },
    trigger: {
      borderTopLeftRadius: 0,
      borderBottomLeftRadius: 0,
      marginLeft: -border.width.thin,
    },
  }),
);

/** Pairs a primary action button with an attached dropdown menu of secondary actions. */
export function SplitButton({
  label,
  items,
  variant,
  size,
  disabled = false,
  menuLabel,
  onPress,
  onSelect,
  style,
}: SplitButtonProps) {
  const defaults = useDefaults("SplitButton");
  const resolvedVariant = variant ?? defaults?.variant ?? "secondary";
  const resolvedSize = size ?? defaults?.size ?? "md";
  const labels = useLabels();
  const styles = useStyles();
  const triggerLabel = menuLabel ?? labels.moreActions;
  const menuItems = items.map((item) => ({
    label: item.label,
    disabled: disabled || item.disabled,
    danger: item.danger,
    onSelect: () => onSelect?.(item.id),
  }));

  return (
    <View style={[styles.root, style]}>
      <Button
        variant={resolvedVariant}
        size={resolvedSize}
        disabled={disabled}
        onPress={onPress}
        style={styles.action}
      >
        {label}
      </Button>
      <Menu
        label={triggerLabel}
        items={menuItems}
        trigger={
          <Button
            variant={resolvedVariant}
            size={resolvedSize}
            disabled={disabled}
            iconStart={chevronDown}
            accessibilityLabel={triggerLabel}
            style={styles.trigger}
          />
        }
      />
    </View>
  );
}
