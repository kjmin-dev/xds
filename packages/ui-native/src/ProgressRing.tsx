import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useDefaults } from "./defaults.ts";
import { progressRingGeometry } from "./progressRingMetrics.ts";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { themed, useColors, useControl } from "./theme.ts";

export type ProgressRingSize = "sm" | "md" | "lg";

export type ProgressRingProps = {
  /** How far along, from 0 to 1. Values outside are clamped. */
  value: number;
  /** Says what is progressing; a screen reader reads it with the percentage. */
  label: string;
  /** Ring diameter token (`sm` 24pt, `md` 48pt, `lg` 64pt). Takes `Defaults` when unset. */
  size?: ProgressRingSize;
  /** Shows the rounded percentage centered inside `md`/`lg` rings or beside `sm` rings. */
  showValue?: boolean;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

const STROKE_WIDTH: Record<ProgressRingSize, number> = { sm: 3, md: 4, lg: 5 };

/**
 * A determinate circular progress indicator, from 0 to 1, for uploads, downloads and timers.
 * For work of unknown length use a Spinner.
 */
export function ProgressRing({
  value,
  label,
  size: givenSize,
  showValue = false,
  style,
}: ProgressRingProps) {
  const defaults = useDefaults("ProgressRing");
  const size = givenSize ?? defaults.size ?? "md";
  const styles = useStyles();
  const colors = useColors();
  const control = useControl();

  const diameter = {
    sm: control.progressRingSm,
    md: control.progressRingMd,
    lg: control.progressRingLg,
  }[size];
  const strokeWidth = STROKE_WIDTH[size];
  const { clamped, percent, center, radius, circumference, dashOffset } = progressRingGeometry(
    diameter,
    strokeWidth,
    value,
  );
  const percentText = `${percent}%`;

  return (
    <View
      accessible
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      accessibilityValue={{ min: 0, max: 100, now: percent, text: percentText }}
      style={[size === "sm" && showValue ? styles.inline : styles.root, style]}
    >
      <View style={[styles.ring, { width: diameter, height: diameter }]}>
        <Svg
          width={diameter}
          height={diameter}
          viewBox={`0 0 ${diameter} ${diameter}`}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
        >
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={colors.progressTrack}
            strokeWidth={strokeWidth}
            fill="none"
          />
          {/* Omit the active arc at 0% so a round cap never draws a stray dot at 12 o'clock. */}
          {clamped > 0 && (
            <Circle
              cx={center}
              cy={center}
              r={radius}
              stroke={colors.progressFill}
              strokeWidth={strokeWidth}
              fill="none"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
              transform={`rotate(-90 ${center} ${center})`}
            />
          )}
        </Svg>
        {showValue && size !== "sm" && (
          // The progressbar announces its percentage itself; read here too, it would be heard twice.
          <View
            aria-hidden
            importantForAccessibility="no-hide-descendants"
            style={[StyleSheet.absoluteFill, styles.center]}
          >
            <Text
              variant={size === "lg" ? "label" : "footnote"}
              tone="primary"
              style={styles.number}
            >
              {percentText}
            </Text>
          </View>
        )}
      </View>
      {showValue && size === "sm" && (
        <View aria-hidden importantForAccessibility="no-hide-descendants">
          <Text variant="footnote" tone="secondary" style={styles.number}>
            {percentText}
          </Text>
        </View>
      )}
    </View>
  );
}

const useStyles = themed(({ space }) =>
  StyleSheet.create({
    root: {
      alignSelf: "flex-start",
      alignItems: "center",
      justifyContent: "center",
    },
    inline: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: space[2],
    },
    ring: {
      alignItems: "center",
      justifyContent: "center",
    },
    center: {
      alignItems: "center",
      justifyContent: "center",
    },
    number: {
      // Digits of one width, so the percentage does not shift as progress updates.
      fontVariant: ["tabular-nums"],
    },
  }),
);
