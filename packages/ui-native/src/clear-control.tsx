import { circleX } from "@acme/tokens/icons";
import type { RefObject } from "react";
import {
  AccessibilityInfo,
  type HostInstance,
  Pressable,
  type StyleProp,
  StyleSheet,
  type ViewStyle,
} from "react-native";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./labels.ts";
import { themed, useColors } from "./theme.ts";

/**
 * The control in a field that takes its choice away. It lies beside the field's own press area
 * and not inside it, where VoiceOver would not find it.
 */
export function ClearControl({
  label,
  fieldRef,
  onPress,
  style,
}: {
  /** The field's label, which the control's name ends with. */
  label: string;
  fieldRef: RefObject<HostInstance | null>;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  const colors = useColors();
  const labels = useLabels();
  return (
    <Pressable
      role="button"
      aria-label={`${labels.clear} ${label}`}
      onPress={() => {
        onPress();
        // The control goes with the choice, and a screen reader's place on it with it. A frame
        // later the field is drawn without them.
        requestAnimationFrame(() => {
          if (fieldRef.current) AccessibilityInfo.sendAccessibilityEvent(fieldRef.current, "focus");
        });
      }}
      style={[styles.control, style]}
    >
      {({ pressed }) => (
        <Icon
          icon={circleX}
          size="sm"
          color={pressed ? colors.fieldText : colors.fieldPlaceholder}
        />
      )}
    </Pressable>
  );
}

/** For a field that is one press area: the control over its end, before its icon or in its place. */
export const useClearStyles = themed(({ border, size, space }) =>
  StyleSheet.create({
    /** Around the field and the control. */
    around: {
      justifyContent: "center",
    },
    control: {
      position: "absolute",
      end: border.width.thin + space[3] + size.touch.iconSm + space[1],
    },
    /** Its middle is where the icon's is. */
    controlOverIcon: {
      position: "absolute",
      end: border.width.thin + space[3] + (size.touch.iconSm - size.touch.targetMin) / 2,
    },
    /** Room for it at the end of what the field shows. */
    value: {
      marginEnd: size.touch.targetMin + space[1],
    },
    /** The same where the field leaves its icon out. */
    valueAlone: {
      marginEnd: (size.touch.targetMin + size.touch.iconSm) / 2 + space[1],
    },
  }),
);

const useStyles = themed(({ size }) =>
  StyleSheet.create({
    control: {
      width: size.touch.targetMin,
      height: size.touch.targetMin,
      alignItems: "center",
      justifyContent: "center",
    },
  }),
);
