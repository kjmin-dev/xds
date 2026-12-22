import type { Component } from "../components.ts";

export const SourcesPage: Component = {
  name: "Sources",
  slug: "sources",
  summary:
    "Displays inline citation pills or an expandable list of cited references with title, domain/URL, and optional snippet.",
  guidance: [
    'Use `variant="inline"` for compact citation pills beneath a paragraph and `variant="list"` for full reference cards with snippets.',
    "The pointer or the keyboard's focus on an inline citation shows its title, domain and snippet beside it. A source with neither a domain nor a snippet has no preview.",
    "Provide `onSelect` to open the source when a citation is pressed.",
  ],
  example:
    'import { Sources } from "@acme/ui";\n\n<Sources\n  label="Cited references"\n  variant="list"\n  items={[\n    { id: "wcag", title: "WCAG 2.1 Guidelines", url: "https://www.w3.org/TR/WCAG21/", domain: "w3.org" },\n  ]}\n/>',
  exampleLanguage: "tsx",
  props: [
    {
      name: "label",
      type: "string",
      description: "Required. Accessible name for the source list.",
    },
    { name: "items", type: "SourceItem[]", description: "Required. Cited references." },
    {
      name: "variant",
      type: '"inline" | "list"',
      description: 'Layout style. Defaults to `"inline"`.',
    },
    {
      name: "onSelect",
      type: "(id: string) => void",
      description: "Called when a source is selected.",
    },
  ],
  demo: "web",
  preview: "Sources",
};
