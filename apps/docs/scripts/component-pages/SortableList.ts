import type { Component } from "../components.ts";

export const SortableListPage: Component = {
  name: "SortableList",
  slug: "sortable-list",
  summary:
    "A list whose rows a person puts in order, by dragging or with a button for each direction.",
  guidance: [
    "A row is dragged by the handle at its start, with a mouse, a pen or a finger. The buttons at its end do the same for the keyboard and a screen reader, and keep the focus on the row they move.",
    "`onReorder` is called once for each move, as the row is let go. Put the items in the order of the ids it gives; until the app does, the list shows the old order.",
    "A `disabled` item keeps its place, and the others are reordered around it.",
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
      description:
        "Required. The items in order: `id`, `label`, and optionally `description` and `disabled`.",
    },
    { name: "disabled", type: "boolean", description: "Keeps every row in its place." },
    { name: "moveUpLabel", type: "string", description: "Overrides the move-up accessible label." },
    {
      name: "moveDownLabel",
      type: "string",
      description: "Overrides the move-down accessible label.",
    },
    {
      name: "onReorder",
      type: "(ids: string[]) => void",
      description: "Called with the ids of all items in their new order.",
    },
  ],
  demo: "web",
  preview: "SortableList",
};
