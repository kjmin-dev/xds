import { el, row, ui } from "../kit.ts";

export const progressRing = () => [
  el(
    "div",
    { class: "flex flex-col gap-4" },
    row(
      "sizes",
      ui.ProgressRing({ label: "Sync", value: 0.35, size: "sm", showValue: true }),
      ui.ProgressRing({ label: "Upload", value: 0.65, size: "md", showValue: true }),
      ui.ProgressRing({ label: "Backup", value: 0.88, size: "lg", showValue: true }),
    ),
    row(
      "states",
      ui.ProgressRing({ label: "Starting", value: 0, size: "md", showValue: true }),
      ui.ProgressRing({ label: "Halfway", value: 0.5, size: "md" }),
      ui.ProgressRing({ label: "Complete", value: 1, size: "md", showValue: true }),
    ),
  ),
];
