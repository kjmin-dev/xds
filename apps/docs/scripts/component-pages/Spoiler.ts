import type { Component } from "../components.ts";

export const SpoilerPage: Component = {
  name: "Spoiler",
  slug: "spoiler",
  summary:
    "Clamps long text or content to a line limit with a localized Show more / Show less toggle.",
  guidance: [
    "Use Spoiler for long descriptions, release notes, or comments where the first few lines provide enough context before expanding.",
    "Toggle labels fall back to `Labels.showMore` and `Labels.showLess` unless overridden.",
    "Content that fits in `maxLines` has no toggle.",
  ],
  example: `import { Spoiler, Text } from "@acme/ui";

<Spoiler label="Release notes" maxLines={2}>
  <Text>Long multi-paragraph release notes…</Text>
</Spoiler>`,
  exampleLanguage: "tsx",
  props: [
    {
      name: "label",
      type: "string",
      description: "Required. Accessible name describing the collapsible content.",
    },
    {
      name: "maxLines",
      type: "number",
      description: "Maximum visible lines while collapsed. Defaults to `3`.",
    },
    { name: "expanded", type: "boolean", description: "Controlled expanded state." },
    {
      name: "defaultExpanded",
      type: "boolean",
      description: "Initial uncontrolled expanded state.",
    },
    { name: "expandLabel", type: "string", description: "Overrides the expand button label." },
    { name: "collapseLabel", type: "string", description: "Overrides the collapse button label." },
    {
      name: "onExpandedChange",
      type: "(expanded: boolean) => void",
      description: "Called when the expanded state toggles.",
    },
    { name: "children", type: "ReactNode", description: "Required. Content to clamp or reveal." },
  ],
  demo: "web",
  preview: "Spoiler",
};
