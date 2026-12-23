import type { SortableListItem } from "../../sortable-list.ts";
import { el, ui } from "../kit.ts";

const STAGES: readonly SortableListItem[] = [
  { id: "tokens", label: "Design tokens", description: "The single source of truth" },
  { id: "primitives", label: "Web primitives", description: "Shared behavior and styles" },
  { id: "review", label: "Review", description: "Always the third stage", disabled: true },
  { id: "preview", label: "Design preview", description: "Every component in both modes" },
  { id: "release", label: "Release" },
];

export const sortableList = () => [
  el(
    "div",
    { class: "max-w-md" },
    ui.SortableList({
      label: "Build stages",
      items: ({ sortableOrder }) =>
        sortableOrder.flatMap((id) => STAGES.find((stage) => stage.id === id) ?? []),
      onReorder: (_, sortableOrder) => ({ sortableOrder }),
    }),
  ),
];
