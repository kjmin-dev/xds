import { layoutGrid, list, slidersHorizontal } from "@acme/tokens/icons";
import { el, keep, row, ui } from "../kit.ts";

const FORMAT_OPTIONS = [
  { value: "bold", label: "Bold" },
  { value: "italic", label: "Italic" },
  { value: "underline", label: "Underline" },
];

const VIEW_OPTIONS = [
  { value: "list", label: "List", icon: list, iconOnly: true },
  { value: "grid", label: "Grid", icon: layoutGrid, iconOnly: true },
  { value: "table", label: "Table", icon: slidersHorizontal, iconOnly: true },
];

export const toggleGroup = () => [
  el(
    "div",
    { class: "flex flex-col gap-4" },
    row(
      "multiple",
      ui.ToggleGroup({
        label: "Text formatting",
        options: FORMAT_OPTIONS,
        multiple: true,
        values: (state) => state.formatting,
        onValuesChange: (_, values) => ({ formatting: values }),
      }),
    ),
    row(
      "icon only",
      ui.ToggleGroup({
        label: "Layout view",
        options: VIEW_OPTIONS,
        size: "sm",
        values: (state) => state.align,
        onValuesChange: (_, values) => ({ align: values }),
      }),
    ),
    row(
      "disabled",
      ui.ToggleGroup({
        label: "Locked toolbar",
        options: FORMAT_OPTIONS,
        values: ["bold"],
        onValuesChange: keep,
        disabled: true,
      }),
    ),
  ),
];
