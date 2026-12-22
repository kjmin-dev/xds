import type { Component } from "../components.ts";

export const ScrollAreaPage: Component = {
  name: "ScrollArea",
  slug: "scroll-area",
  summary: "Scrollable container with token-styled scrollbars and optional edge fade masks.",
  guidance: [
    "Use ScrollArea for bounded lists, sidebars, or code/log panels on pointer clients where consistent scrollbar styling improves clarity.",
    "Always provide `label` so keyboard and screen-reader users can identify the scrollable region.",
    "With `fadeEdges` the content fades only at an edge that has more beyond it, so an area that is scrolled to its end, or that fits, has no fade there.",
  ],
  example: `import { ScrollArea, Text } from "@acme/ui";

<ScrollArea label="Activity log" maxHeight={160} fadeEdges>
  <Text>Recent build events…</Text>
</ScrollArea>`,
  exampleLanguage: "tsx",
  props: [
    {
      name: "label",
      type: "string",
      description: "Required. Accessible name for the scrollable region.",
    },
    {
      name: "orientation",
      type: '"vertical" | "horizontal" | "both"',
      description: 'Scroll axis. Defaults to `"vertical"`.',
    },
    {
      name: "fadeEdges",
      type: "boolean",
      description: "Fades the content at each edge that has more beyond it.",
    },
    { name: "maxHeight", type: "number", description: "Maximum height in pixels." },
    { name: "children", type: "ReactNode", description: "Required. Scrollable content." },
  ],
  demo: "web",
  preview: "ScrollArea",
};
