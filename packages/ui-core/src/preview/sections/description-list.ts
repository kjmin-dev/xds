import { el, ui } from "../kit.ts";

const ITEMS = [
  { id: "owner", term: "Owner", description: "Grace Hopper" },
  { id: "region", term: "Region", description: "us-west-2" },
  { id: "tier", term: "Tier", description: "Production" },
  { id: "uptime", term: "Uptime", description: "99.98%" },
] as const;

export const descriptionList = () => [
  el(
    "div",
    { class: "flex flex-col gap-4 max-w-lg" },
    ui.DescriptionList({ items: ITEMS, layout: "horizontal" }),
    ui.DescriptionList({ items: ITEMS, layout: "grid", columns: 2 }),
  ),
];
