import { ui } from "../kit.ts";
import type { Overlay } from "../page.ts";

export const hoverCard = (overlay?: Overlay) => [
  ui.HoverCard(
    { defaultOpen: overlay === "hovercard", trigger: ui.Button({}, "Project owner") },
    ui.Text({}, "Design systems team"),
    ui.Link({ href: "#menu" }, "Review actions"),
  ),
];
