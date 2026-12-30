import { useState } from "react";
import {
  I18nManager,
  type StyleProp,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import Svg, { Line, Path, Polygon, Polyline, Rect, Text as SvgText } from "react-native-svg";
import {
  areaPoints,
  chartBars,
  chartColor,
  chartCount,
  chartDescription,
  chartScale,
  chartSlices,
  labelEvery,
  linePoints,
  placeName,
  placeX,
  svgPoints,
  valueY,
} from "./chartLayout.ts";
import { useDefaults } from "./defaults.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors, useTheme } from "./theme.ts";

export type ChartVariant = "line" | "area" | "bar" | "pie" | "donut";

export type ChartSeries = {
  id: string;
  label: string;
  data: readonly number[];
  /** Which of the six chart colors it has, from 1. Its place among the series without it. */
  colorIndex?: number;
};

export type ChartProps = {
  /** Names the chart. A screen reader reads it with every value. */
  label: string;
  variant?: ChartVariant;
  /** What is drawn. A pie and a donut draw the first series, a slice for each value. */
  series: readonly ChartSeries[];
  /** What each value of a series belongs to, in order. */
  categories?: readonly string[];
  height?: number;
  showGrid?: boolean;
  showLegend?: boolean;
  showAxis?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** How wide a character of a label is, for its size: SVG text cannot be measured beforehand. */
const CHARACTER = 0.6;

// In the device's language, as TimePicker's times are.
const numbers = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const format = (value: number) => numbers.format(value);

/**
 * Values as lines, areas, bars, or the slices of a pie or a donut. Bars and areas start at zero,
 * and a negative value goes down from it.
 */
export function Chart({
  label,
  variant: givenVariant,
  series,
  categories,
  height = 220,
  showGrid = true,
  showLegend = true,
  showAxis = true,
  style,
}: ChartProps) {
  const defaults = useDefaults("Chart");
  const variant = givenVariant ?? defaults.variant ?? "line";
  const styles = useStyles();
  const colors = useColors();
  const { border, radius, space, typography } = useTheme();
  const { fontScale } = useWindowDimensions();
  const rtl = I18nManager.isRTL;
  const [width, setWidth] = useState(0);

  const palette = [
    colors.chart1,
    colors.chart2,
    colors.chart3,
    colors.chart4,
    colors.chart5,
    colors.chart6,
  ];
  const colorOf = (colorIndex: number | undefined, place: number) =>
    palette[chartColor(colorIndex, place)];

  const round = variant === "pie" || variant === "donut";
  const [first] = series;
  const drawn = round ? series.slice(0, 1) : series;

  const text = typography.footnote.fontSize * fontScale;
  const scale = chartScale(series, variant === "line");
  const names = scale.ticks.map(format);
  const widthOf = (words: readonly string[]) =>
    Math.max(0, ...words.map((word) => word.length)) * text * CHARACTER;
  const gutter = showAxis ? widthOf(names) + space[2] : 0;
  // Half a line above the highest value, whose label is centered on it.
  const top = text / 2 + border.width.thick;
  const plot = {
    left: rtl ? 0 : gutter,
    top,
    width: Math.max(1, width - gutter),
    height: Math.max(1, height - top - (showAxis ? text + space[3] : border.width.thick)),
  };
  const count = chartCount(series, categories?.length);
  const zero = valueY(0, scale, plot);
  const every = labelEvery(widthOf(categories ?? []) + space[1], count, plot.width);

  const outer = Math.max(1, Math.min(width, height) / 2 - border.width.thick);
  const slices =
    round && first
      ? chartSlices(
          first.data,
          { x: width / 2, y: height / 2 },
          outer,
          variant === "donut" ? outer * 0.55 : 0,
        )
      : [];
  const sliceColor = (index: number) => colorOf((first?.colorIndex ?? 1) + index, index);

  const lines =
    variant === "line" || variant === "area"
      ? series.flatMap((each, at) =>
          linePoints(each.data, count, scale, plot, rtl).map((run, part) => ({
            key: `${each.id}-${part}`,
            color: colorOf(each.colorIndex, at),
            run,
          })),
        )
      : [];
  const bars = variant === "bar" ? chartBars(series, count, scale, plot, rtl) : [];
  const legend = round
    ? (first?.data ?? []).map((_, index) => ({
        key: String(index),
        color: sliceColor(index),
        name: placeName(categories, index),
      }))
    : series.map((each, at) => ({
        key: each.id,
        color: colorOf(each.colorIndex, at),
        name: each.label,
      }));

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={chartDescription(label, drawn, categories, format)}
      style={[styles.root, style]}
    >
      <View style={{ height }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 && (
          <Svg width={width} height={height}>
            {!round &&
              scale.ticks.map((tick) => {
                const y = valueY(tick, scale, plot);
                return showGrid && tick !== 0 ? (
                  <Line
                    key={`grid-${tick}`}
                    x1={plot.left}
                    x2={plot.left + plot.width}
                    y1={y}
                    y2={y}
                    stroke={colors.chartGrid}
                    strokeWidth={border.width.thin}
                  />
                ) : null;
              })}
            {!round &&
              showAxis &&
              scale.ticks.map((tick, index) => (
                <SvgText
                  key={`tick-${tick}`}
                  x={rtl ? width - gutter + space[2] : gutter - space[2]}
                  // Digits stand on the baseline and are about seven tenths of the size tall.
                  y={valueY(tick, scale, plot) + text * 0.35}
                  fontSize={text}
                  fontFamily={typography.footnote.fontFamily}
                  fill={colors.chartAxis}
                  textAnchor={rtl ? "start" : "end"}
                >
                  {names[index]}
                </SvgText>
              ))}
            {!round &&
              showAxis &&
              categories?.map((category, index) =>
                index % every === 0 ? (
                  <SvgText
                    key={`category-${index}`}
                    x={placeX(index, count, plot, rtl)}
                    y={height - space[1]}
                    fontSize={text}
                    fontFamily={typography.footnote.fontFamily}
                    fill={colors.chartAxis}
                    textAnchor="middle"
                  >
                    {category}
                  </SvgText>
                ) : null,
              )}

            {variant === "area" &&
              lines.map(({ key, color, run }) => (
                <Polygon
                  key={`area-${key}`}
                  points={svgPoints(areaPoints(run, zero))}
                  fill={color}
                  fillOpacity={0.18}
                />
              ))}
            {bars.map((bar) => (
              <Rect
                key={`bar-${bar.series}-${bar.index}`}
                x={bar.x}
                y={bar.y}
                width={bar.width}
                height={bar.height}
                rx={Math.min(radius.sm / 3, bar.width / 2, bar.height / 2)}
                fill={colorOf(series[bar.series]?.colorIndex, bar.series)}
              />
            ))}
            {!round && scale.min <= 0 && scale.max >= 0 && (
              // Over the shapes, which start at it.
              <Line
                x1={plot.left}
                x2={plot.left + plot.width}
                y1={zero}
                y2={zero}
                stroke={colors.chartAxis}
                strokeWidth={border.width.thin}
              />
            )}
            {lines.map(({ key, color, run }) =>
              run.length === 1 ? (
                // One value has no line to draw.
                <Line
                  key={`point-${key}`}
                  x1={run[0]?.x}
                  x2={run[0]?.x}
                  y1={run[0]?.y}
                  y2={run[0]?.y}
                  stroke={color}
                  strokeWidth={space[2]}
                  strokeLinecap="round"
                />
              ) : (
                <Polyline
                  key={`line-${key}`}
                  points={svgPoints(run)}
                  fill="none"
                  stroke={color}
                  strokeWidth={border.width.thick}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ),
            )}
            {slices.map((slice) => (
              <Path
                key={`slice-${slice.index}`}
                d={slice.path}
                fill={sliceColor(slice.index)}
                stroke={colors.backgroundSurface}
                strokeWidth={border.width.thick}
              />
            ))}
          </Svg>
        )}
      </View>

      {showLegend && (
        <View style={styles.legend}>
          {legend.map(({ key, color, name }) => (
            <View key={key} style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: color }]} />
              <Text variant="detail" tone="secondary">
                {name}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const useStyles = themed(({ radius, space }) =>
  StyleSheet.create({
    root: {
      alignSelf: "stretch",
      gap: space[2],
    },
    legend: {
      flexDirection: "row",
      flexWrap: "wrap",
      columnGap: space[3],
      rowGap: space[1],
    },
    legendItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[1],
    },
    swatch: {
      width: space["2_5"],
      height: space["2_5"],
      borderRadius: radius.full,
    },
  }),
);
