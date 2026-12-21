import { el, ui } from "../kit.ts";

const TRAFFIC = [
  { id: "direct", label: "Direct", value: 456, formattedValue: "456" },
  { id: "search", label: "Search", value: 320, formattedValue: "320" },
  { id: "referral", label: "Referral", value: 184, formattedValue: "184" },
  { id: "social", label: "Social", value: 92, formattedValue: "92" },
] as const;

export const barList = () => [
  el(
    "div",
    { class: "grid max-w-2xl gap-6 md:grid-cols-2" },
    ui.BarList({ label: "Traffic sources", items: TRAFFIC, tone: "accent" }),
    ui.BarList({ label: "Top channels", items: TRAFFIC, tone: "success", size: "sm", sort: true }),
  ),
];
