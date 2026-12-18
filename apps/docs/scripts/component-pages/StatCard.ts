import type { Component } from "../components.ts";

export const StatCardPage: Component = {
  name: "StatCard",
  slug: "stat-card",
  summary:
    "Displays a KPI metric with a label, tabular-numeral value, optional trend delta, description, and inline sparkline.",
  guidance: [
    "Values and deltas use `tabular-nums` so columns of cards stay vertically aligned.",
    "Pair `deltaTone` with a visible sign (`+` / `-`) so trend direction never relies on color alone.",
  ],
  example:
    'import { StatCard } from "@acme/ui";\n\n<StatCard\n  label="Monthly active users"\n  value="48,290"\n  delta="+12.4%"\n  deltaTone="success"\n  description="Compared to previous 30 days"\n  sparkline={[32, 35, 39, 42, 45, 48]}\n/>',
  exampleLanguage: "tsx",
  props: [
    { name: "label", type: "string", description: "Metric title." },
    { name: "value", type: "string", description: "Primary formatted metric value." },
    { name: "delta", type: "string", description: "Optional trend delta string." },
    {
      name: "deltaTone",
      type: '"neutral" | "success" | "danger"',
      description: 'Tone for `delta`. Defaults to `"neutral"`.',
    },
    { name: "description", type: "string", description: "Optional supporting context." },
    {
      name: "sparkline",
      type: "number[]",
      description: "Optional numeric series rendered as a sparkline.",
    },
  ],
  demo: "web",
  preview: "StatCard",
};
