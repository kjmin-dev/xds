import { rotateCcw, rotateCw, trash } from "@acme/tokens/icons";
import type { ToggleGroupOption } from "../../toggle-group.ts";
import { bind, el, keep, ui } from "../kit.ts";

const FORMATS: readonly ToggleGroupOption[] = [
  { value: "bold", label: "Bold" },
  { value: "italic", label: "Italic" },
  { value: "underline", label: "Underline" },
];

// The controls are any of the library's, and the first toolbar is one stop of the Tab key.
export const toolbar = () => [
  el(
    "div",
    { class: "flex flex-wrap items-start gap-4" },
    ui.Toolbar(
      { label: "Formatting" },
      ui.IconButton({ icon: rotateCcw, label: "Undo", size: "sm", onPress: keep }),
      ui.IconButton({ icon: rotateCw, label: "Redo", size: "sm", disabled: true }),
      ui.ToggleGroup({
        label: "Style",
        options: FORMATS,
        multiple: true,
        size: "sm",
        values: ({ formatting }) => formatting,
        onValuesChange: (_, formatting) => ({ formatting }),
      }),
      ui.Checkbox({ label: "Wrap", ...bind("toolbarWrap", "checked") }),
      ui.Button({ size: "sm", variant: "ghost", onPress: keep }, "Clear"),
    ),
    ui.Toolbar(
      { label: "Canvas", orientation: "vertical" },
      ui.Button({ size: "sm", variant: "ghost", onPress: keep }, "Move"),
      ui.Button({ size: "sm", variant: "ghost", onPress: keep }, "Draw"),
      ui.Button({ size: "sm", variant: "ghost", iconStart: trash, onPress: keep }, "Erase"),
    ),
  ),
];
