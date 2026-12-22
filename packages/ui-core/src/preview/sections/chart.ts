import { el, ui } from "../kit.ts";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"] as const;
const SERIES = [
  { id: "revenue", label: "Revenue", data: [24, 38, 32, 48, 54, 62] },
  { id: "cost", label: "Cost", data: [18, 22, 20, 28, 30, 34] },
] as const;
const RESULT = [
  { id: "web", label: "Web", data: [12, 18, -6, -14, 9, 21] },
  { id: "native", label: "Native", data: [-8, 0, 5, -11, 14, 12.5], colorIndex: 4 },
] as const;
const SHARE = [{ id: "share", label: "Share", data: [42, 28, 18, 12] }] as const;
const SHARE_LABELS = ["Web", "iOS", "Android", "Desktop"] as const;

export const chart = () => [
  el(
    "div",
    { class: "grid max-w-4xl gap-6 md:grid-cols-2" },
    ui.Chart({
      label: "Revenue trend",
      variant: "line",
      series: SERIES,
      categories: MONTHS,
      height: 180,
    }),
    ui.Chart({
      label: "Cumulative growth",
      variant: "area",
      series: SERIES,
      categories: MONTHS,
      height: 180,
    }),
    ui.Chart({
      label: "Monthly comparison",
      variant: "bar",
      series: SERIES,
      categories: MONTHS,
      height: 180,
    }),
    // From zero, up and down; a zero has no bar.
    ui.Chart({
      label: "Net result",
      variant: "bar",
      series: RESULT,
      categories: MONTHS,
      height: 180,
    }),
    ui.Chart({
      label: "Net result, filled",
      variant: "area",
      series: RESULT,
      categories: MONTHS,
      height: 180,
    }),
    ui.Chart({
      label: "Platform share",
      variant: "donut",
      series: SHARE,
      categories: SHARE_LABELS,
      height: 180,
    }),
    ui.Chart({
      label: "Platform share, whole",
      variant: "pie",
      series: SHARE,
      categories: SHARE_LABELS,
      height: 180,
    }),
  ),
];
