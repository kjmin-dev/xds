import { useState } from "react";
import { I18nManager, Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { useDefaults } from "./defaults.ts";
import { Icon } from "./Icon.tsx";
import { PartText } from "./Text.tsx";
import { useColors, useControl } from "./theme.ts";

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
  const c = useColors();
  const control = useControl();
  const [own, setOwn] = useState(0);
  const count = Number.isFinite(max) ? Math.max(1, Math.floor(max)) : 5;
  const step = allowHalf ? 0.5 : 1;
  const clamp = (n: number) =>
    Math.round(Math.max(0, Math.min(count, Number.isFinite(n) ? n : 0)) / step) * step;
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
        accessibilityValue={{ min: 0, max: count, now: current }}
        accessibilityState={{ disabled }}
        accessibilityActions={
          disabled || readOnly ? [] : [{ name: "increment" }, { name: "decrement" }]
        }
        onAccessibilityAction={(e) => {
          const a = e.nativeEvent.actionName;
          if (a === "increment") change(current + step);
          if (a === "decrement") change(current - step);
        }}
        style={{ flexDirection: "row", flexWrap: "wrap" }}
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
                change(i + (allowHalf && leading ? 0.5 : 1));
              }}
              style={{
                width: target,
                minHeight: target,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View pointerEvents="none">
                <Icon
                  name="star"
                  size={size}
                  filled={current >= i + 1}
                  color={
                    disabled ? c.ratingDisabled : current >= i + 1 ? c.ratingFilled : c.ratingEmpty
                  }
                />
                {half && (
                  <View style={{ position: "absolute" }}>
                    <Icon
                      name="star-half"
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
