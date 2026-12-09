import { chevronDown, chevronUp } from "@acme/tokens/icons";
import { type ReactNode, useState } from "react";
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { Icon } from "./Icon.tsx";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type CollapsibleProps = {
  title: string;
  open?: boolean;
  defaultOpen?: boolean;
  disabled?: boolean;
  children?: ReactNode;
  onOpenChange?: (open: boolean) => void;
  style?: StyleProp<ViewStyle>;
};

const useStyles = themed(({ border, radius, space }) =>
  StyleSheet.create({
    root: {
      borderWidth: border.width.thin,
      borderRadius: radius.md,
      overflow: "hidden",
    },
    trigger: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space[2],
      paddingHorizontal: space[3],
      paddingVertical: space[3],
    },
    disabled: {
      opacity: 0.5,
    },
    panel: {
      borderTopWidth: border.width.thin,
      padding: space[3],
    },
  }),
);

export function Collapsible(props: CollapsibleProps) {
  const styles = useStyles();
  const colors = useColors();
  const { title, defaultOpen = false, disabled = false, children, onOpenChange, style } = props;
  const controlled = props.open !== undefined;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isOpen = controlled ? Boolean(props.open) : uncontrolledOpen;

  const toggle = () => {
    if (disabled) return;
    const next = !isOpen;
    if (!controlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  return (
    <View
      style={[
        styles.root,
        { borderColor: colors.accordionBorder, backgroundColor: colors.backgroundSurface },
        style,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen, disabled }}
        disabled={disabled}
        onPress={toggle}
        style={[styles.trigger, disabled && styles.disabled]}
      >
        <Text variant="body-strong">{title}</Text>
        <Icon icon={isOpen ? chevronUp : chevronDown} size="sm" color={colors.accordionIcon} />
      </Pressable>
      {isOpen ? (
        <View style={[styles.panel, { borderTopColor: colors.accordionBorder }]}>{children}</View>
      ) : null}
    </View>
  );
}
