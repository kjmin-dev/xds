import type { Component } from "../components.ts";

export const ToolbarPage: Component = {
  name: "Toolbar",
  slug: "toolbar",
  summary: "Single tab-stop toolbar grouping related action controls with roving arrow-key focus.",
  guidance: [
    "Use Toolbar on pointer clients to group formatting, editor, or canvas controls into a single Tab stop.",
    "Arrow keys move focus horizontally or vertically across controls according to `orientation`.",
  ],
  example: `import { Button, Toolbar } from "@acme/ui";

<Toolbar label="Text formatting">
  <Button size="sm">Bold</Button>
  <Button size="sm">Italic</Button>
  <Button size="sm">Underline</Button>
</Toolbar>`,
  exampleLanguage: "tsx",
  props: [
    { name: "label", type: "string", description: "Required. Accessible name for the toolbar." },
    {
      name: "orientation",
      type: '"horizontal" | "vertical"',
      description: 'Layout and arrow-key axis. Defaults to `"horizontal"`.',
    },
    { name: "children", type: "ReactNode", description: "Required. Controls inside the toolbar." },
  ],
  demo: "web",
  preview: "Layout & Modality",
};
