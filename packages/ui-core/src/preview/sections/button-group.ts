import { el, keep, ui } from "../kit.ts";

export const buttonGroup = () => [
  el(
    "div",
    { class: "flex flex-col gap-3" },
    ui.ButtonGroup(
      { label: "Formatting", attached: true },
      ui.Button({ onPress: keep }, "Day"),
      ui.Button({ onPress: keep }, "Week"),
      ui.Button({ onPress: keep }, "Month"),
    ),
    ui.ButtonGroup(
      { label: "Actions", orientation: "horizontal" },
      ui.Button({ variant: "primary", onPress: keep }, "Save"),
      ui.Button({ onPress: keep }, "Cancel"),
    ),
  ),
];
