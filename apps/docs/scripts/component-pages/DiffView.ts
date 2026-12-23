import type { Component } from "../components.ts";

export const DiffViewPage: Component = {
  name: "DiffView",
  slug: "diff-view",
  summary:
    "Displays code or text additions and removals in a unified or split diff layout with optional line numbers.",
  guidance: [
    "Always pair color highlighting with `+` and `-` prefixes so changes never rely on color alone.",
    'Use `layout="unified"` for narrow containers and `layout="split"` for side-by-side reviews.',
  ],
  example:
    'import { DiffView } from "@acme/ui";\n\n<DiffView\n  label="Token diff"\n  filename="src/tokens.ts"\n  lines={[\n    { type: "context", content: "const mode = theme.mode;", oldLine: 12, newLine: 12 },\n    { type: "removed", content: "return resolveColor(mode);", oldLine: 13 },\n    { type: "added", content: "return resolveColor(mode, contrast);", newLine: 13 },\n  ]}\n/>',
  exampleLanguage: "tsx",
  props: [
    {
      name: "label",
      type: "string",
      description: "Required. Accessible name for the diff region.",
    },
    {
      name: "lines",
      type: "DiffLine[]",
      description:
        "Required. Context, added, and removed lines: `type`, `content`, `oldLine` and `newLine`.",
    },
    { name: "filename", type: "string", description: "Optional header filename." },
    {
      name: "layout",
      type: '"unified" | "split"',
      description: 'Presentation mode. Defaults to `"unified"`.',
    },
    {
      name: "showLineNumbers",
      type: "boolean",
      description: "Displays old/new line number gutters. Defaults to `true`.",
    },
  ],
  demo: "web",
  preview: "DiffView",
};
