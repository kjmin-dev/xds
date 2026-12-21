import type { Component } from "../components.ts";

export const SortableListPage: Component = {
  name: "SortableList",
  slug: "sortable-list",
  summary: "Reorderable list providing accessible move-up and move-down controls for every item.",
  guidance: [
    "Every item exposes explicit move-up and move-down controls so reordering works seamlessly with keyboard, screen readers, and touch without requiring drag-only gestures.",
    "Button labels default to `Labels.moveUp` and `Labels.moveDown`.",
  ],
  example: `import { SortableList } from "@acme/ui";

<SortableList
  label="Build stages"
  items={items}
  onReorder={(ids) => reorderByIds(ids)}
/>`,
  exampleLanguage: "tsx",
  props: [
    {
      name: "label",
      type: "string",
      description: "Required. Accessible name for the sortable list.",
    },
    {
      name: "items",
      type: "SortableListItem[]",
      description: "Required. Ordered items to display.",
    },
    { name: "disabled", type: "boolean", description: "Disables reordering controls." },
    { name: "moveUpLabel", type: "string", description: "Overrides the move-up accessible label." },
    {
      name: "moveDownLabel",
      type: "string",
      description: "Overrides the move-down accessible label.",
    },
    {
      name: "onReorder",
      type: "(ids: string[]) => void",
      description: "Called with the new ordered list of item IDs.",
    },
  ],
  demo: "web",
  preview: "Layout & Modality",
};
