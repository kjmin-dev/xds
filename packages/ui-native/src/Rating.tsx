import { star, starHalf } from "@acme/tokens/icons";
import { useState } from "react";
import {
  I18nManager,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useDefaults } from "./defaults.ts";
import { Icon } from "./Icon.tsx";
import { ratingAccessibilityValue, ratingAt, ratingCount, snapRating } from "./ratingValues.ts";
import { PartText } from "./Text.tsx";
import { themed, useColors, useControl } from "./theme.ts";

export type RatingSize = "sm" | "md" | "lg";
export type RatingProps = {
  label: string;
  value?: number;
  max?: number;
  allowHalf?: boolean;
  size?: RatingSize;
  readOnly?: boolean;
  disabled?: boolean;
  onChange?: (value: number) => void;
  style?: StyleProp<ViewStyle>;
};
export function Rating({
  label,
  value,
  max = 5,
  allowHalf = false,
  size: given,
  readOnly = false,
  disabled = false,
  onChange,
  style,
}: RatingProps) {
  const defaults = useDefaults("Rating");
  const size = given ?? defaults.size ?? "md";
  const styles = useStyles();
  const c = useColors();
  const control = useControl();
  const [own, setOwn] = useState(0);
  const count = ratingCount(max);
  const step = allowHalf ? 0.5 : 1;
  const clamp = (n: number) => snapRating(n, count, allowHalf);
  const current = clamp(value ?? own);
  const target = Math.max(
    control.targetMin,
    { sm: control.iconSm, md: control.iconMd, lg: control.iconLg }[size],
  );
  const change = (next: number) => {
    const result = clamp(next);
    if (disabled || readOnly || result === current) return;
    if (value === undefined) setOwn(result);
    onChange?.(result);
  };
  return (
    <View style={style}>
      <PartText variant="label">{label}</PartText>
      <View
        accessible
        accessibilityRole={readOnly ? "text" : "adjustable"}
        accessibilityLabel={label}
        accessibilityValue={ratingAccessibilityValue(current, count)}
        accessibilityState={{ disabled }}
        accessibilityActions={
          disabled || readOnly ? [] : [{ name: "increment" }, { name: "decrement" }]
        }
        onAccessibilityAction={(e) => {
          const a = e.nativeEvent.actionName;
          if (a === "increment") change(current + step);
          if (a === "decrement") change(current - step);
        }}
        style={styles.stars}
      >
        {Array.from({ length: count }, (_, i) => {
          const half = current === i + 0.5;
          return (
            <Pressable
              key={i}
              accessible={false}
              disabled={disabled || readOnly}
              onPress={(e) => {
                const leading = e.nativeEvent.locationX < target / 2 !== I18nManager.isRTL;
                change(ratingAt(i, leading, allowHalf));
              }}
              style={styles[size]}
            >
              <View pointerEvents="none">
                <Icon
                  icon={star}
                  size={size}
                  filled={current >= i + 1}
                  color={
                    disabled ? c.ratingDisabled : current >= i + 1 ? c.ratingFilled : c.ratingEmpty
                  }
                />
                {half && (
                  <View style={styles.half}>
                    <Icon
                      icon={starHalf}
                      directional
                      size={size}
                      filled
                      color={disabled ? c.ratingDisabled : c.ratingFilled}
                    />
                  </View>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = themed(({ size }) => {
  const control = size.touch;
  // A star is pressed anywhere in the minimum target around it.
  const star = (icon: number) => {
    const side = Math.max(control.targetMin, icon);
    return {
      width: side,
      minHeight: side,
      alignItems: "center",
      justifyContent: "center",
    } as const;
  };
  return StyleSheet.create({
    stars: {
      flexDirection: "row",
      flexWrap: "wrap",
    },
    sm: star(control.iconSm),
    md: star(control.iconMd),
    lg: star(control.iconLg),
    // The half star is drawn over the empty one it fills.
    half: {
      position: "absolute",
    },
  });
});
