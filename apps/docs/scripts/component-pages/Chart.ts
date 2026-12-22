import type { Component } from "../components.ts";

export const ChartPage: Component = {
  name: "Chart",
  slug: "chart",
  summary:
    "Token-driven cross-platform data visualization supporting line, area, bar, pie, and donut charts.",
  guidance: [
    "Series automatically map to WCAG-verified `chart.1`–`chart.6` semantic color tokens in light and dark modes.",
    "Always provide a descriptive `label` and keep legends visible when plotting multiple series.",
  ],
  example:
    'import { Chart } from "@acme/ui";\n\n<Chart label="Revenue" variant="line" categories={["Jan", "Feb", "Mar"]} series={[{ id: "rev", label: "Revenue", data: [24, 38, 48] }]} />',
  exampleLanguage: "tsx",
  props: [
    { name: "label", type: "string", description: "Accessible name describing the chart." },
    {
      name: "variant",
      type: '"line" | "area" | "bar" | "pie" | "donut"',
      description: 'Chart type. Defaults to `"line"`.',
    },
    { name: "series", type: "ChartSeries[]", description: "Ordered series to plot." },
    {
      name: "categories",
      type: "string[]",
      description: "X-axis category labels or pie/donut slice labels.",
    },
    { name: "height", type: "number", description: "Chart height in pixels. Defaults to `220`." },
    {
      name: "showGrid",
      type: "boolean",
      description: "Draws horizontal grid lines. Defaults to `true`.",
    },
    {
      name: "showLegend",
      type: "boolean",
      description: "Shows the series legend. Defaults to `true`.",
    },
    { name: "showAxis", type: "boolean", description: "Shows axis labels. Defaults to `true`." },
  ],
  demo: "web",
  preview: "Chart",
};
