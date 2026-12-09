import type { Component } from "../components.ts";

export const CopyButtonPage: Component = {
  name: "CopyButton",
  slug: "copy-button",
  summary: "A button that copies a string to the clipboard and briefly confirms completion.",
  guidance: [
    "Switches its icon and label to the copied state for `copiedDuration` milliseconds without moving focus.",
    "Reads `Labels.copy` and `Labels.copied` by default so localized apps get translated feedback automatically.",
  ],
  example:
    'import { CopyButton } from "@acme/ui";\n\n<CopyButton value="xds doctor" label="Copy command" />',
  exampleLanguage: "tsx",
  props: [
    { name: "value", type: "string", description: "Text written to the clipboard." },
    { name: "label", type: "string", description: "Overrides `Labels.copy`." },
    { name: "copiedLabel", type: "string", description: "Overrides `Labels.copied`." },
    { name: "variant", type: '"secondary" | "ghost"', description: "Defaults to `secondary`." },
    { name: "size", type: '"sm" | "md"', description: "Defaults to `md`." },
    { name: "disabled", type: "boolean", description: "Disables copying." },
    {
      name: "copiedDuration",
      type: "number",
      description: "Milliseconds to show copied state; defaults to 2000.",
    },
    { name: "onCopy", type: "(value: string) => void", description: "Called after copying." },
  ],
  demo: "web",
  preview: "CopyButton",
};
