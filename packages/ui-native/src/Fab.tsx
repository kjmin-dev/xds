import { x } from "@acme/tokens/icons";
import { useState } from "react";
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { useDefaults } from "./defaults.ts";
import { Icon, type IconGlyph } from "./Icon.tsx";
import { triggerHaptic } from "./motion.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type FabSize = "md" | "lg";
export type FabTone = "accent" | "neutral";

export type FabAction = {
  id: string;
  label: string;
  icon?: IconGlyph;
};

export type FabProps = {
  /** Primary icon drawn inside the floating action button. */
  icon: IconGlyph;
  /** Accessible name for the button. */
  label: string;
  /** Button diameter: `"md"` (56pt) or `"lg"` (64pt). */
  size?: FabSize;
  /** Visual prominence: `"accent"` or `"neutral"`. */
  tone?: FabTone;
  /** Optional speed-dial actions revealed when the button is toggled open. */
  actions?: readonly FabAction[];
  /** Controlled open state for the speed-dial action list. */
  open?: boolean;
  /** Called when the primary button is pressed (without speed-dial actions). */
  onPress?: () => void;
  /** Called when the speed-dial open state changes. */
  onOpenChange?: (open: boolean) => void;
  /** Called with the chosen speed-dial action's id. */
  onAction?: (id: string) => void;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

const FAB_DIAMETER: Record<FabSize, number> = {
  md: 56,
  lg: 64,
};

/**
 * Floating action button for the primary screen action, with an optional expandable speed-dial
 * stack of secondary actions.
 */
export function Fab({
  icon,
  label,
  size: givenSize,
  tone: givenTone,
  actions,
  open: controlledOpen,
  onPress,
  onOpenChange,
  onAction,
  style,
}: FabProps) {
  const defaults = useDefaults("Fab");
  const size = givenSize ?? defaults.size ?? "md";
  const tone = givenTone ?? defaults.tone ?? "accent";

  const styles = useStyles();
  const colors = useColors();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);

  const hasActions = actions !== undefined && actions.length > 0;
  const isOpen = hasActions ? (controlledOpen ?? uncontrolledOpen) : false;

  const backgroundColor = tone === "neutral" ? colors.fabNeutralBackground : colors.fabBackground;
  const foregroundColor = tone === "neutral" ? colors.fabNeutralText : colors.fabText;
  const diameter = FAB_DIAMETER[size];

  const handleMainPress = () => {
    triggerHaptic("impactLight");
    if (hasActions) {
      const next = !isOpen;
      if (controlledOpen === undefined) setUncontrolledOpen(next);
      onOpenChange?.(next);
      return;
    }
    onPress?.();
  };

  const handleActionPress = (id: string) => {
    triggerHaptic("selection");
    if (controlledOpen === undefined) setUncontrolledOpen(false);
    onOpenChange?.(false);
    onAction?.(id);
  };

  return (
    <View style={[styles.root, style]}>
      {hasActions && isOpen && (
        <View style={styles.actions}>
          {actions.map((action) => (
            <Pressable
              key={action.id}
              role="button"
              aria-label={action.label}
              onPress={() => handleActionPress(action.id)}
              style={({ pressed }) => [
                styles.actionItem,
                {
                  backgroundColor: colors.backgroundRaised,
                  borderColor: colors.borderDefault,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              {action.icon !== undefined && (
                <Icon icon={action.icon} size="sm" color={colors.textPrimary} />
              )}
              <Text variant="label" tone="primary">
                {action.label}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      <Pressable
        role="button"
        aria-label={label}
        aria-expanded={hasActions ? isOpen : undefined}
        onPress={handleMainPress}
        style={({ pressed }) => [
          styles.button,
          {
            width: diameter,
            height: diameter,
            backgroundColor,
            opacity: pressed ? 0.9 : 1,
          },
        ]}
      >
        <Icon icon={isOpen ? x : icon} size={size === "lg" ? "lg" : "md"} color={foregroundColor} />
      </Pressable>
    </View>
  );
}

const useStyles = themed(({ border, radius, shadow, space }) =>
  StyleSheet.create({
    root: {
      alignItems: "flex-end",
      gap: space[2],
    },
    actions: {
      alignItems: "flex-end",
      gap: space[2],
    },
    actionItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[2],
      paddingHorizontal: space[3],
      paddingVertical: space[2],
      borderRadius: radius.full,
      borderWidth: border.width.thin,
      shadowColor: shadow.overlay.color,
      shadowOffset: { width: shadow.overlay.offsetX, height: shadow.overlay.offsetY },
      shadowRadius: shadow.overlay.blur,
      shadowOpacity: 1,
      elevation: 6,
    },
    button: {
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radius.full,
      shadowColor: shadow.overlay.color,
      shadowOffset: { width: shadow.overlay.offsetX, height: shadow.overlay.offsetY },
      shadowRadius: shadow.overlay.blur,
      shadowOpacity: 1,
      elevation: 8,
    },
  }),
);
