import type { Component } from "../components.ts";

export const HoverCardPage: Component = {
  name: "HoverCard",
  slug: "hover-card",
  summary: "An interactive preview beside a hovered or focused control.",
  guidance: [
    "Available on the four web clients and GPUI. Keep essential information accessible from the control itself.",
  ],
  example:
    'import { Button, HoverCard, Link } from "@acme/ui";\n\n<HoverCard trigger={<Button>Project owner</Button>}><Link href="#team">Design systems team</Link></HoverCard>',
  exampleLanguage: "tsx",
  props: [
    {
      name: "trigger",
      type: "ReactNode",
      description: "The control that opens the preview.",
    },
    {
      name: "children",
      type: "ReactNode",
      description: "Preview content, including links and buttons.",
    },
    {
      name: "open",
      type: "boolean",
      description: "Controlled visibility.",
    },
    {
      name: "defaultOpen",
      type: "boolean",
      description: "Initial uncontrolled visibility.",
    },
    {
      name: "onOpenChange",
      type: "(open: boolean) => void",
      description: "Receives visibility requests.",
    },
    {
      name: "placement",
      type: '"top" | "bottom"',
      description: "Preferred side. Defaults to bottom.",
    },
    {
      name: "openDelay",
      type: "number",
      description: "Hover delay in milliseconds.",
    },
    {
      name: "closeDelay",
      type: "number",
      description: "Time to cross from the trigger to the surface in milliseconds.",
    },
  ],
  demo: "web",
  preview: "HoverCard",
};
