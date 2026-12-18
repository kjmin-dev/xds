import type { Component } from "../components.ts";

export const MeterPage: Component = {
  name: "Meter",
  slug: "meter",
  summary:
    "Displays a scalar measurement within a known range with optional low, high, and optimum thresholds.",
  guidance: [
    'Use `Meter` for capacity, quota, or score readings (`role="meter"`); use `ProgressBar` for task completion.',
    'With `tone="auto"`, supply `low`, `high`, and `optimum` to automatically color the fill as `success`, `warning`, or `danger`.',
  ],
  example:
    'import { Meter } from "@acme/ui";\n\n<Meter label="Storage used" value={72} min={0} max={100} low={30} high={80} optimum={20} valueLabel="72%" />',
  exampleLanguage: "tsx",
  props: [
    { name: "value", type: "number", description: "Current scalar measurement." },
    { name: "label", type: "string", description: "Accessible and visible label." },
    { name: "min", type: "number", description: "Lower bound. Defaults to `0`." },
    { name: "max", type: "number", description: "Upper bound. Defaults to `100`." },
    { name: "low", type: "number", description: "Lower threshold." },
    { name: "high", type: "number", description: "Upper threshold." },
    { name: "optimum", type: "number", description: "Optimal value used when `tone` is `auto`." },
    { name: "valueLabel", type: "string", description: "Formatted value readout." },
    {
      name: "tone",
      type: '"auto" | "accent" | "success" | "warning" | "danger"',
      description: 'Fill color tone. Defaults to `"auto"`.',
    },
  ],
  demo: "web",
  preview: "Meter",
};
