import type { Component } from "../components.ts";

export const DescriptionListPage: Component = {
  name: "DescriptionList",
  slug: "description-list",
  summary:
    "Displays structured term-and-description metadata pairs in stacked, horizontal, or grid layout.",
  guidance: [
    "Use `horizontal` for key-value summary rows and `grid` for compact multi-column metadata.",
    "Keep terms short and scannable so values align cleanly.",
  ],
  example:
    'import { DescriptionList } from "@acme/ui";\n\n<DescriptionList\n  layout="horizontal"\n  items={[\n    { term: "Owner", description: "Grace Hopper" },\n    { term: "Region", description: "us-west-2" },\n  ]}\n/>',
  exampleLanguage: "tsx",
  props: [
    {
      name: "items",
      type: "DescriptionItem[]",
      description: "List of `{ id?, term, description }` pairs.",
    },
    {
      name: "layout",
      type: '"stacked" | "horizontal" | "grid"',
      description: 'Arrangement of pairs. Defaults to `"stacked"`.',
    },
    { name: "columns", type: "number", description: "Column count (1–3) when `layout` is `grid`." },
  ],
  demo: "web",
  preview: "DescriptionList",
};
