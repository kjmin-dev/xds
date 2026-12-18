import type { Component } from "../components.ts";

export const SparklinePage: Component = {
  name: "Sparkline",
  slug: "sparkline",
  summary: "Renders an inline compact trend line or mini bar chart without axes or legends.",
  guidance: [
    "Pair `Sparkline` with numeric values (such as inside `StatCard` or table cells) for compact trend context.",
    "Always provide a clear `label` describing what the series represents.",
  ],
  example:
    'import { Sparkline } from "@acme/ui";\n\n<Sparkline data={[12, 18, 15, 24, 31]} label="Weekly signups" variant="line" tone="accent" />',
  exampleLanguage: "tsx",
  props: [
    { name: "data", type: "number[]", description: "Ordered numeric series to plot." },
    { name: "label", type: "string", description: "Accessible label describing the trend." },
    {
      name: "variant",
      type: '"line" | "bar"',
      description: 'Visual style. Defaults to `"line"`.',
    },
    {
      name: "tone",
      type: '"accent" | "success" | "danger" | "neutral"',
      description: 'Semantic color tone. Defaults to `"accent"`.',
    },
    { name: "width", type: "number", description: "Width in pixels. Defaults to `96`." },
    { name: "height", type: "number", description: "Height in pixels. Defaults to `28`." },
  ],
  demo: "web",
  preview: "Sparkline",
};
