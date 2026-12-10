import type { Component } from "../components.ts";

export const CollapsiblePage: Component = {
  name: "Collapsible",
  slug: "collapsible",
  summary: "A single expandable disclosure panel for optional details.",
  guidance: [
    "Use Collapsible for a standalone disclosure; use Accordion for a stacked list of related panels.",
    "Supports both controlled (`open` + `onOpenChange`) and uncontrolled (`defaultOpen`) state.",
  ],
  example:
    'import { Collapsible, Text } from "@acme/ui";\n\n<Collapsible title="Release notes" defaultOpen>\n  <Text>Includes density tokens, reduced motion, and new components.</Text>\n</Collapsible>',
  exampleLanguage: "tsx",
  props: [
    { name: "title", type: "string", description: "Visible trigger heading." },
    { name: "open", type: "boolean", description: "Controlled open state." },
    { name: "defaultOpen", type: "boolean", description: "Initial uncontrolled open state." },
    { name: "disabled", type: "boolean", description: "Prevents toggling." },
    { name: "onOpenChange", type: "(open: boolean) => void", description: "Called when toggled." },
    { name: "children", type: "ReactNode", description: "Content shown while open." },
  ],
  demo: "web",
  preview: "Collapsible",
};
