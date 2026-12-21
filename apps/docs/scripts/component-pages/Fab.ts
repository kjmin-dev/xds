import type { Component } from "../components.ts";

export const FabPage: Component = {
  name: "Fab",
  slug: "fab",
  summary:
    "Floating action button for the primary screen action, with optional speed-dial actions.",
  guidance: [
    "Use at most one Fab per screen for the primary creation or compose action.",
    "Pass `actions` to reveal a compact speed-dial list of related secondary actions with `open`, `onOpenChange`, and `onAction`.",
    "Always provide a clear `label` for assistive technology.",
  ],
  example: `import { Fab } from "@acme/ui-native";

<Fab
  icon="plus"
  label="Create"
  actions={[
    { id: "note", label: "New note", icon: "file-text" },
    { id: "task", label: "New task", icon: "check" },
  ]}
  onAction={handleAction}
/>`,
  exampleLanguage: "tsx",
  props: [
    {
      name: "icon",
      type: "IconName",
      description: "Required. Icon rendered inside the floating button.",
    },
    {
      name: "label",
      type: "string",
      description: "Required. Accessible name for the floating action button.",
    },
    { name: "size", type: '"md" | "lg"', description: 'Button diameter. Defaults to `"md"`.' },
    {
      name: "tone",
      type: '"accent" | "neutral"',
      description: 'Surface color role. Defaults to `"accent"`.',
    },
    {
      name: "actions",
      type: "FabAction[]",
      description: "Optional speed-dial actions revealed when opened.",
    },
    { name: "open", type: "boolean", description: "Controlled open state of the speed-dial menu." },
    {
      name: "onPress",
      type: "() => void",
      description: "Called when pressed without speed-dial actions.",
    },
    {
      name: "onOpenChange",
      type: "(open: boolean) => void",
      description: "Called when the speed-dial menu opens or closes.",
    },
    {
      name: "onAction",
      type: "(id: string) => void",
      description: "Called when a speed-dial action is selected.",
    },
  ],
  demo: "native",
};
