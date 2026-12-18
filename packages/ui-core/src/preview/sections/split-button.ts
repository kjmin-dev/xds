import { el, keep, ui } from "../kit.ts";

const ITEMS = [
  { id: "draft", label: "Save as draft" },
  { id: "schedule", label: "Schedule publish" },
  { id: "delete", label: "Discard", danger: true },
] as const;

export const splitButton = () => [
  el(
    "div",
    { class: "flex flex-wrap items-center gap-3" },
    ui.SplitButton({
      label: "Publish",
      variant: "primary",
      items: ITEMS,
      onPress: keep,
      onSelect: keep,
    }),
    ui.SplitButton({
      label: "Export",
      variant: "secondary",
      items: [
        { id: "csv", label: "Export CSV" },
        { id: "json", label: "Export JSON" },
      ],
      onPress: keep,
      onSelect: keep,
    }),
  ),
];
