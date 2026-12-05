import { ui } from "../kit.ts";
export const colorPicker = () => [
  ui.ColorPicker({
    label: "Accent color",
    defaultValue: "#3366CC",
    swatches: ["#3366CC", "#EB6500", "#FFF", "#000"],
    description: "Used for report highlights.",
  }),
  ui.ColorPicker({ label: "Locked color", value: "#663399", disabled: true }),
];
