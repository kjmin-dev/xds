import type { Component } from "../components.ts";

export const CodeBlockPage: Component = {
  name: "CodeBlock",
  slug: "code-block",
  summary:
    "A monospace code snippet with optional title, language badge, line numbers, and copy action.",
  guidance: [
    "Uses the design system's monospace font tokens and surface tokens across light, dark, and high-contrast modes.",
    "Enable showLineNumbers for multi-line references where readers discuss specific lines.",
    "Set copyable to false for non-copyable output snippets.",
  ],
  example:
    'import { CodeBlock } from "@acme/ui";\n\n<CodeBlock\n  title="Verify"\n  language="sh"\n  code={"xds doctor\\nmise run check:affected"}\n  showLineNumbers\n/>',
  exampleLanguage: "tsx",
  props: [
    { name: "code", type: "string", description: "The source text to display." },
    {
      name: "language",
      type: "string",
      description: "Optional language label shown in the header.",
    },
    { name: "title", type: "string", description: "Optional filename or heading in the header." },
    { name: "showLineNumbers", type: "boolean", description: "Shows a 1-based line gutter." },
    {
      name: "copyable",
      type: "boolean",
      description: "Shows a built-in CopyButton; defaults to true.",
    },
    { name: "copyLabel", type: "string", description: "Overrides `Labels.copy`." },
    { name: "copiedLabel", type: "string", description: "Overrides `Labels.copied`." },
    {
      name: "onCopy",
      type: "(value: string) => void",
      description: "Called after copying the snippet.",
    },
  ],
  demo: "web",
  preview: "CodeBlock",
};
