import { el, ui } from "../kit.ts";

const SERIES = [12, 18, 15, 24, 22, 31, 28, 36] as const;
const DOWN = [32, 29, 30, 24, 22, 18, 15, 14] as const;

export const sparkline = () => [
  el(
    "div",
    { class: "flex flex-wrap items-center gap-6" },
    ui.Sparkline({ data: SERIES, label: "Weekly signups", variant: "line", tone: "accent" }),
    ui.Sparkline({ data: SERIES, label: "Weekly revenue", variant: "bar", tone: "success" }),
    ui.Sparkline({ data: DOWN, label: "Error rate", variant: "line", tone: "danger" }),
  ),
];
