import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import Svg, { Line, Path, Polygon, Polyline, Rect, Text as SvgText } from "react-native-svg";
import { useDefaults } from "./defaults.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type ChartVariant = "line" | "area" | "bar" | "pie" | "donut";

export type ChartSeries = {
  id: string;
  label: string;
  data: readonly number[];
  colorIndex?: number;
};

export type ChartProps = {
  label: string;
  variant?: ChartVariant;
  series: readonly ChartSeries[];
  categories?: readonly string[];
  height?: number;
  showGrid?: boolean;
  showLegend?: boolean;
  showAxis?: boolean;
  style?: StyleProp<ViewStyle>;
};

const useStyles = themed(({ space }) =>
  StyleSheet.create({
    root: {
      gap: space[2],
    },
    legend: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: space[3],
    },
    legendItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[1],
    },
    swatch: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
  }),
);

/** Token-driven cross-platform data visualization supporting line, area, bar, pie, and donut charts. */
export function Chart({
  label,
  variant,
  series,
  categories,
  height = 220,
  showGrid = true,
  showLegend = true,
  showAxis = true,
  style,
}: ChartProps) {
  const defaults = useDefaults("Chart");
  const resolvedVariant = variant ?? defaults?.variant ?? "line";
  const styles = useStyles();
  const colors = useColors();
  const palette = [
    colors.chart1,
    colors.chart2,
    colors.chart3,
    colors.chart4,
    colors.chart5,
    colors.chart6,
  ] as const;

  const seriesColor = (s: ChartSeries, idx: number): string => {
    const raw = s.colorIndex ?? idx + 1;
    const slot = (((Math.round(raw) - 1) % 6) + 6) % 6;
    return palette[slot] ?? colors.chart1;
  };

  const isCircular = resolvedVariant === "pie" || resolvedVariant === "donut";
  const viewW = isCircular ? height : 360;
  const padLeft = showAxis ? 34 : 8;
  const padRight = 12;
  const padTop = 12;
  const padBottom = showAxis ? 22 : 8;
  const innerW = Math.max(1, viewW - padLeft - padRight);
  const innerH = Math.max(1, height - padTop - padBottom);

  const values: number[] = [];
  for (const s of series) {
    for (const v of s.data) {
      if (Number.isFinite(v)) values.push(v);
    }
  }
  const minVal = values.length > 0 ? Math.min(0, ...values) : 0;
  const maxVal = values.length > 0 ? Math.max(...values) : 100;
  const span = maxVal === minVal ? 1 : maxVal - minVal;
  const ticks = [0, 1, 2, 3].map((i) => Math.round((minVal + (span / 3) * i) * 100) / 100);

  const pointsFor = (data: readonly number[]) =>
    data
      .map((v, i) => {
        const safe = Number.isFinite(v) ? v : minVal;
        const x =
          data.length === 1 ? padLeft + innerW / 2 : padLeft + (i / (data.length - 1)) * innerW;
        const y = padTop + (1 - (safe - minVal) / span) * innerH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");

  const areaFor = (data: readonly number[]) => {
    const line = pointsFor(data);
    if (!line) return "";
    const baseY = (height - padBottom).toFixed(1);
    const firstX = data.length === 1 ? (padLeft + innerW / 2).toFixed(1) : padLeft.toFixed(1);
    const lastX =
      data.length === 1 ? (padLeft + innerW / 2).toFixed(1) : (padLeft + innerW).toFixed(1);
    return `${firstX},${baseY} ${line} ${lastX},${baseY}`;
  };

  const slices = (() => {
    if (!isCircular) return [];
    const first = series[0];
    if (!first || first.data.length === 0) return [];
    const raw = first.data.map((v) => (Number.isFinite(v) && v > 0 ? v : 0));
    const total = raw.reduce((a, b) => a + b, 0);
    if (total <= 0) return [];
    const cx = viewW / 2;
    const cy = height / 2;
    const outerR = Math.max(20, height / 2 - 12);
    const innerR = resolvedVariant === "donut" ? outerR * 0.55 : 0;
    const result: { label: string; color: string; d: string }[] = [];
    let start = -Math.PI / 2;
    for (let i = 0; i < raw.length; i++) {
      const val = raw[i] ?? 0;
      const sweep = Math.min(Math.PI * 1.9999, (val / total) * Math.PI * 2);
      const end = start + sweep;
      const large = sweep > Math.PI ? 1 : 0;
      const x1 = cx + outerR * Math.cos(start);
      const y1 = cy + outerR * Math.sin(start);
      const x2 = cx + outerR * Math.cos(end);
      const y2 = cy + outerR * Math.sin(end);
      const d =
        innerR > 0
          ? `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${outerR.toFixed(1)} ${outerR.toFixed(1)} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} L ${(cx + innerR * Math.cos(end)).toFixed(1)} ${(cy + innerR * Math.sin(end)).toFixed(1)} A ${innerR.toFixed(1)} ${innerR.toFixed(1)} 0 ${large} 0 ${(cx + innerR * Math.cos(start)).toFixed(1)} ${(cy + innerR * Math.sin(start)).toFixed(1)} Z`
          : `M ${cx.toFixed(1)} ${cy.toFixed(1)} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${outerR.toFixed(1)} ${outerR.toFixed(1)} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
      start = end;
      result.push({
        label: categories?.[i] ?? `${first.label} ${i + 1}`,
        color: palette[i % 6] ?? colors.chart1,
        d,
      });
    }
    return result;
  })();

  const maxCount = series.reduce((acc, s) => Math.max(acc, s.data.length), 0);

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={[styles.root, style]}
    >
      <Svg width="100%" height={height} viewBox={`0 0 ${viewW} ${height}`}>
        {!isCircular && showGrid
          ? ticks.map((_t, idx) => {
              const y = padTop + (1 - idx / 3) * innerH;
              return (
                <Line
                  key={`g-${idx}`}
                  x1={padLeft}
                  x2={viewW - padRight}
                  y1={y}
                  y2={y}
                  stroke={colors.chartGrid}
                  strokeWidth={1}
                />
              );
            })
          : null}

        {!isCircular && showAxis
          ? ticks.map((t, idx) => {
              const y = padTop + (1 - idx / 3) * innerH;
              return (
                <SvgText
                  key={`y-${idx}`}
                  x={padLeft - 6}
                  y={y + 4}
                  fontSize={10}
                  fill={colors.chartAxis}
                  textAnchor="end"
                >
                  {String(t)}
                </SvgText>
              );
            })
          : null}

        {!isCircular && showAxis && categories
          ? categories.map((cat, idx) => {
              const x =
                categories.length === 1
                  ? padLeft + innerW / 2
                  : padLeft + (idx / (categories.length - 1)) * innerW;
              return (
                <SvgText
                  key={`x-${idx}`}
                  x={x}
                  y={height - 4}
                  fontSize={10}
                  fill={colors.chartAxis}
                  textAnchor="middle"
                >
                  {cat}
                </SvgText>
              );
            })
          : null}

        {resolvedVariant === "area"
          ? series.map((s, idx) => (
              <Polygon
                key={`a-${s.id}`}
                points={areaFor(s.data)}
                fill={seriesColor(s, idx)}
                fillOpacity={0.18}
              />
            ))
          : null}

        {resolvedVariant === "line" || resolvedVariant === "area"
          ? series.map((s, idx) => (
              <Polyline
                key={`l-${s.id}`}
                points={pointsFor(s.data)}
                fill="none"
                stroke={seriesColor(s, idx)}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))
          : null}

        {resolvedVariant === "bar" && maxCount > 0
          ? Array.from({ length: maxCount }, (_, i) => {
              const groupW = innerW / maxCount;
              const groupPad = Math.min(10, groupW * 0.2);
              const gap = series.length > 1 ? 2 : 0;
              const barW = Math.max(
                2,
                (groupW - groupPad - gap * (series.length - 1)) / series.length,
              );
              const startX = padLeft + i * groupW + groupPad / 2;
              return series.map((s, sIdx) => {
                const v = s.data[i] ?? 0;
                const h = Math.max(2, (((Number.isFinite(v) ? v : 0) - minVal) / span) * innerH);
                return (
                  <Rect
                    key={`b-${sIdx}-${i}`}
                    x={startX + sIdx * (barW + gap)}
                    y={padTop + innerH - h}
                    width={barW}
                    height={h}
                    rx={2}
                    fill={seriesColor(s, sIdx)}
                  />
                );
              });
            })
          : null}

        {isCircular
          ? slices.map((slice, idx) => (
              <Path
                key={`s-${idx}`}
                d={slice.d}
                fill={slice.color}
                stroke={colors.backgroundSurface}
                strokeWidth={1.5}
              />
            ))
          : null}
      </Svg>

      {showLegend ? (
        <View style={styles.legend}>
          {isCircular
            ? slices.map((slice, idx) => (
                <View key={idx} style={styles.legendItem}>
                  <View style={[styles.swatch, { backgroundColor: slice.color }]} />
                  <Text variant="detail" style={{ color: colors.textSecondary }}>
                    {slice.label}
                  </Text>
                </View>
              ))
            : series.map((s, idx) => (
                <View key={s.id} style={styles.legendItem}>
                  <View style={[styles.swatch, { backgroundColor: seriesColor(s, idx) }]} />
                  <Text variant="detail" style={{ color: colors.textSecondary }}>
                    {s.label}
                  </Text>
                </View>
              ))}
        </View>
      ) : null}
    </View>
  );
}
