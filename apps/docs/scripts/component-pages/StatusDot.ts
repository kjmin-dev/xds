import type { Component } from "../components.ts";

export const StatusDotPage: Component = {
  name: "StatusDot",
  slug: "status-dot",
  summary:
    "Compact semantic status indicator dot with optional reduced-motion-aware pulse and text label.",
  guidance: [
    "Always pair `StatusDot` with a `label` or surrounding status text so state is never communicated by color alone.",
    "The `pulse` animation automatically disables when the user prefers reduced motion.",
  ],
  example:
    'import { StatusDot } from "@acme/ui";\n\n<StatusDot tone="success" label="Online" pulse />',
  exampleLanguage: "tsx",
  props: [
    {
      name: "tone",
      type: '"neutral" | "accent" | "success" | "warning" | "danger"',
      description: 'Semantic color. Defaults to `"neutral"`.',
    },
    { name: "size", type: '"sm" | "md" | "lg"', description: 'Dot size. Defaults to `"md"`.' },
    { name: "pulse", type: "boolean", description: "Enables a subtle pulse animation." },
    { name: "label", type: "string", description: "Optional visible status label." },
  ],
  demo: "web",
  preview: "StatusDot",
};
