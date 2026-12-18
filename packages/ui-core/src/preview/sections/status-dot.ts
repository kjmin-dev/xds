import { el, ui } from "../kit.ts";

export const statusDot = () => [
  el(
    "div",
    { class: "flex flex-wrap items-center gap-4" },
    ui.StatusDot({ tone: "success", label: "Online", pulse: true }),
    ui.StatusDot({ tone: "warning", label: "Degraded" }),
    ui.StatusDot({ tone: "danger", label: "Outage" }),
    ui.StatusDot({ tone: "accent", label: "Syncing" }),
    ui.StatusDot({ tone: "neutral", label: "Offline" }),
  ),
];
