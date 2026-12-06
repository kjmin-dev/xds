import { layoutGrid, list } from "@acme/tokens/icons";
import { builder, type Screen } from "../../src/preview/model.ts";

const FORMAT = [
  { value: "bold", label: "Bold" },
  { value: "italic", label: "Italic" },
  { value: "strike", label: "Strikethrough", disabled: true },
  { value: "underline", label: "Underline" },
];

const VIEW = [
  { value: "list", label: "List", icon: list, iconOnly: true },
  { value: "grid", label: "Grid", icon: layoutGrid, iconOnly: true },
];

export function toggleGroup(): Screen {
  const { ui, el, screen } = builder<{ formatting: string[]; view: string[] }>();
  return screen({ formatting: ["bold"], view: ["list"] }, [
    el(
      "form",
      { id: "toggle-form" },
      ui.ToggleGroup({
        label: "Formatting",
        options: FORMAT,
        multiple: true,
        name: "format",
        values: (state) => state.formatting,
        onValuesChange: (_, values) => ({ formatting: values }),
      }),
      ui.ToggleGroup({
        label: "Own view",
        options: VIEW,
        defaultValues: ["list"],
        name: "ownView",
      }),
      ui.Button({ type: "reset" }, "Reset"),
    ),
    ui.ToggleGroup({
      label: "View mode",
      options: VIEW,
      values: (state) => state.view,
      onValuesChange: (_, values) => ({ view: values }),
    }),
    ui.Defaults(
      { value: { ToggleGroup: { size: "sm" } } },
      ui.ToggleGroup({
        label: "Defaulted group",
        options: [{ value: "a", label: "Alpha" }],
        values: [],
      }),
    ),
    el("output", { "aria-label": "Active formatting" }, (state) => state.formatting.join(",")),
    el("output", { "aria-label": "Active view" }, (state) => state.view.join(",")),
  ]);
}
