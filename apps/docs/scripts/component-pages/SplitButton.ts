import type { Component } from "../components.ts";

export const SplitButtonPage: Component = {
  name: "SplitButton",
  slug: "split-button",
  summary: "Pairs a primary action button with an attached dropdown menu of secondary actions.",
  guidance: [
    "Use `SplitButton` when one default action is taken most often and a small set of related alternatives belong in a menu.",
    "Keep the menu trigger labelled via `Labels.moreActions` or an explicit `menuLabel`.",
  ],
  example:
    'import { SplitButton } from "@acme/ui";\n\n<SplitButton\n  label="Publish"\n  variant="primary"\n  items={[{ id: "draft", label: "Save as draft" }]}\n  onPress={publish}\n  onSelect={handleOption}\n/>',
  exampleLanguage: "tsx",
  props: [
    { name: "label", type: "string", description: "Label of the primary action button." },
    {
      name: "items",
      type: "SplitButtonItem[]",
      description: "Secondary menu items (`{ id, label, disabled?, danger? }`).",
    },
    {
      name: "variant",
      type: '"primary" | "secondary"',
      description: 'Visual variant. Defaults to `"secondary"`.',
    },
    { name: "size", type: '"sm" | "md" | "lg"', description: 'Control size. Defaults to `"md"`.' },
    {
      name: "disabled",
      type: "boolean",
      description: "Disables both the primary button and menu trigger.",
    },
    { name: "menuLabel", type: "string", description: "Overrides `Labels.moreActions`." },
    {
      name: "onPress",
      type: "() => void",
      description: "Called when the primary button is pressed.",
    },
    {
      name: "onSelect",
      type: "(id: string) => void",
      description: "Called when a secondary menu item is selected.",
    },
  ],
  demo: "web",
  preview: "SplitButton",
};
