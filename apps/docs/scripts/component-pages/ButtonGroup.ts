import type { Component } from "../components.ts";

export const ButtonGroupPage: Component = {
  name: "ButtonGroup",
  slug: "button-group",
  summary: "Groups related buttons in a row or column with shared spacing or joined borders.",
  guidance: [
    "Use `attached` to merge adjacent button borders and radii into a single connected strip.",
    "Provide `label` so assistive technology announces the purpose of the button group.",
  ],
  example:
    'import { Button, ButtonGroup } from "@acme/ui";\n\n<ButtonGroup label="View range" attached>\n  <Button>Day</Button>\n  <Button>Week</Button>\n  <Button>Month</Button>\n</ButtonGroup>',
  exampleLanguage: "tsx",
  props: [
    { name: "label", type: "string", description: "Optional accessible group label." },
    {
      name: "orientation",
      type: '"horizontal" | "vertical"',
      description: 'Layout direction. Defaults to `"horizontal"`.',
    },
    { name: "attached", type: "boolean", description: "Joins inner borders and radii." },
    { name: "children", type: "ReactNode", description: "Buttons grouped together." },
  ],
  demo: "web",
  preview: "ButtonGroup",
};
