import type { Component } from "../components.ts";

export const StackPage: Component = {
  name: "Stack",
  slug: "stack",
  summary:
    "Token-spaced vertical or horizontal layout container with semantic gap, alignment, and wrapping.",
  guidance: [
    "Use Stack to compose components with consistent spacing tokens (`xs` through `xl`) instead of ad-hoc margin or gap styles.",
    'Choose `layout="horizontal"` with `wrap` for responsive rows of badges, chips, or buttons.',
  ],
  example: `import { Badge, Stack } from "@acme/ui";

<Stack layout="horizontal" gap="sm" align="center">
  <Badge tone="accent">Design</Badge>
  <Badge tone="neutral">Tokens</Badge>
</Stack>`,
  exampleLanguage: "tsx",
  props: [
    {
      name: "layout",
      type: '"vertical" | "horizontal"',
      description: 'Stack direction. Defaults to `"vertical"`.',
    },
    {
      name: "gap",
      type: '"none" | "xs" | "sm" | "md" | "lg" | "xl"',
      description: 'Spacing between items. Defaults to `"md"`.',
    },
    {
      name: "align",
      type: '"start" | "center" | "end" | "stretch"',
      description: 'Cross-axis alignment. Defaults to `"stretch"`.',
    },
    {
      name: "justify",
      type: '"start" | "center" | "end" | "between"',
      description: 'Main-axis distribution. Defaults to `"start"`.',
    },
    { name: "wrap", type: "boolean", description: "Allows items to wrap onto additional lines." },
    { name: "children", type: "ReactNode", description: "Required. Stacked child elements." },
  ],
  demo: "web",
  preview: "Layout & Modality",
};
