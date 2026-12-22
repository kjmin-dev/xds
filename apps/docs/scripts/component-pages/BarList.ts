import type { Component } from "../components.ts";

export const BarListPage: Component = {
  name: "BarList",
  slug: "bar-list",
  summary:
    "Horizontal proportional ranking bars pairing each item label with a relative bar width and value.",
  guidance: [
    "Use `BarList` for ranked breakdowns such as traffic sources, top pages, or category totals.",
    "A value is written as in the reader's language. Pass `formattedValue` when it includes units or currency symbols.",
  ],
  example:
    'import { BarList } from "@acme/ui";\n\n<BarList label="Traffic sources" items={[{ id: "direct", label: "Direct", value: 456 }]} />',
  exampleLanguage: "tsx",
  props: [
    { name: "label", type: "string", description: "Accessible name for the bar list." },
    { name: "items", type: "BarListItem[]", description: "Items to display as proportional bars." },
    { name: "max", type: "number", description: "Optional explicit upper bound." },
    {
      name: "tone",
      type: '"accent" | "neutral" | "success" | "warning" | "danger"',
      description: 'Semantic bar tone. Defaults to `"accent"`.',
    },
    { name: "size", type: '"sm" | "md"', description: 'Row density. Defaults to `"md"`.' },
    {
      name: "showValues",
      type: "boolean",
      description: "Shows trailing values. Defaults to `true`.",
    },
    { name: "sort", type: "boolean", description: "Sorts items descending by value." },
    {
      name: "onSelect",
      type: "(id: string) => void",
      description: "Makes rows interactive buttons.",
    },
  ],
  demo: "web",
  preview: "BarList",
};
