import { el, ui } from "../kit.ts";

const UPTIME = [
  { id: "d1", tone: "success" as const, label: "Day 1: Operational" },
  { id: "d2", tone: "success" as const, label: "Day 2: Operational" },
  { id: "d3", tone: "success" as const, label: "Day 3: Operational" },
  { id: "d4", tone: "warning" as const, label: "Day 4: Degraded" },
  { id: "d5", tone: "success" as const, label: "Day 5: Operational" },
  { id: "d6", tone: "danger" as const, label: "Day 6: Outage" },
  { id: "d7", tone: "info" as const, label: "Day 7: Maintenance" },
  { id: "d8", tone: "empty" as const, label: "Day 8: No data" },
  { id: "d9", tone: "success" as const, label: "Day 9: Operational" },
  { id: "d10", tone: "success" as const, label: "Day 10: Operational" },
];

export const tracker = () => [
  el(
    "div",
    { class: "flex max-w-md flex-col gap-4" },
    ui.Tracker({ label: "API uptime (sm)", segments: UPTIME, size: "sm" }),
    ui.Tracker({ label: "API uptime (md)", segments: UPTIME, size: "md" }),
    ui.Tracker({ label: "API uptime (lg)", segments: UPTIME, size: "lg" }),
  ),
];
