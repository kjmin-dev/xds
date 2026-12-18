import { type StyleProp, View, type ViewStyle } from "react-native";
import Svg, { Polyline, Rect } from "react-native-svg";
import { useDefaults } from "./defaults.ts";
import { useColors } from "./theme.ts";

export type SparklineVariant = "line" | "bar";
export type SparklineTone = "accent" | "success" | "danger" | "neutral";

export type SparklineProps = {
  data: readonly number[];
  label: string;
  variant?: SparklineVariant;
  tone?: SparklineTone;
  width?: number;
  height?: number;
  style?: StyleProp<ViewStyle>;
};

function computePoints(data: readonly number[], width: number, height: number): string {
  const finite = data.filter(Number.isFinite);
  if (finite.length === 0) return "";
  const pad = 2;
  const innerW = Math.max(1, width - pad * 2);
  const innerH = Math.max(1, height - pad * 2);
  if (finite.length === 1) {
    const midY = (pad + innerH / 2).toFixed(2);
    return `${pad.toFixed(2)},${midY} ${(width - pad).toFixed(2)},${midY}`;
  }
  const min = Math.min(...finite);
  const max = Math.max(...finite);
  const span = max - min;
  return finite
    .map((value, index) => {
      const x = pad + (index / (finite.length - 1)) * innerW;
      const ratio = span === 0 ? 0.5 : (value - min) / span;
      const y = pad + (1 - ratio) * innerH;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
}

function computeBars(data: readonly number[], width: number, height: number) {
  const finite = data.filter(Number.isFinite);
  if (finite.length === 0) return [];
  const min = Math.min(0, ...finite);
  const max = Math.max(...finite);
  const span = max - min;
  const gap = finite.length > 1 ? 2 : 0;
  const barWidth = Math.max(1, (width - gap * (finite.length - 1)) / finite.length);
  return finite.map((value, index) => {
    const ratio = span === 0 ? 0.5 : Math.max(0.08, (value - min) / span);
    const barHeight = Math.max(2, ratio * height);
    return {
      x: index * (barWidth + gap),
      y: height - barHeight,
      width: barWidth,
      height: barHeight,
    };
  });
}

/** Renders an inline compact trend line or mini bar chart without axes or legends. */
export function Sparkline({
  data,
  label,
  variant,
  tone,
  width = 96,
  height = 28,
  style,
}: SparklineProps) {
  const defaults = useDefaults("Sparkline");
  const resolvedVariant = variant ?? defaults?.variant ?? "line";
  const resolvedTone = tone ?? defaults?.tone ?? "accent";
  const colors = useColors();
  const color =
    resolvedTone === "success"
      ? colors.statusSuccess
      : resolvedTone === "danger"
        ? colors.statusDanger
        : resolvedTone === "neutral"
          ? colors.textSecondary
          : colors.textAccent;

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={style}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {resolvedVariant === "bar" ? (
          computeBars(data, width, height).map((bar, index) => (
            <Rect
              key={index}
              x={bar.x}
              y={bar.y}
              width={bar.width}
              height={bar.height}
              rx={1}
              fill={color}
            />
          ))
        ) : (
          <Polyline
            points={computePoints(data, width, height)}
            fill="none"
            stroke={color}
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </Svg>
    </View>
  );
}
