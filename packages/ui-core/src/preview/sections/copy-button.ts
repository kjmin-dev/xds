import { el, ui } from "../kit.ts";

export const copyButton = () => [
  el(
    "div",
    { class: "flex flex-wrap items-center gap-3" },
    ui.CopyButton({ value: "npx xds create my-app", label: "Copy command" }),
    ui.CopyButton({ value: "xds_live_9f83a1", variant: "ghost", size: "sm" }),
  ),
];
