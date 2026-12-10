import { el, ui } from "../kit.ts";

export const collapsible = () => [
  el(
    "div",
    { class: "flex flex-col gap-3 max-w-md" },
    ui.Collapsible(
      { title: "Release notes", defaultOpen: true },
      ui.Text({}, "Includes density tokens, reduced motion, and new components."),
    ),
  ),
];
