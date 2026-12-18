import { el, ui } from "../kit.ts";

export const statCard = () => [
  el(
    "div",
    { class: "grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl" },
    ui.StatCard({
      label: "Monthly active users",
      value: "48,290",
      delta: "+12.4%",
      deltaTone: "success",
      description: "Compared to previous 30 days",
      sparkline: [32, 35, 34, 39, 42, 45, 48],
    }),
    ui.StatCard({
      label: "Median latency",
      value: "142 ms",
      delta: "+18 ms",
      deltaTone: "danger",
      description: "p50 across edge regions",
      sparkline: [110, 118, 121, 125, 130, 138, 142],
    }),
  ),
];
