import { builder, type Screen } from "../../src/preview/model.ts";

const QUARTERS = ["Q1", "Q2", "Q3", "Q4"] as const;
const RESULT = [
  { id: "web", label: "Web", data: [40, 0, -20, 1200] },
  { id: "native", label: "Native", data: [10, 30, -40, 600], colorIndex: 5 },
] as const;

/** Each kind of chart of the same values, some of them negative; one read from the right. */
export function chart(): Screen {
  const { ui, screen } = builder<Record<string, never>>();
  const values = { series: RESULT, categories: QUARTERS };
  return screen({}, [
    ui.Chart({ label: "Revenue trend", variant: "line", ...values }),
    ui.Chart({ label: "Revenue area", variant: "area", ...values }),
    ui.Chart({ label: "Revenue bars", variant: "bar", ...values }),
    ui.Chart({
      label: "Uptime",
      variant: "line",
      series: [{ id: "uptime", label: "Uptime", data: [98.2, 98.6, 99.1, 98.9] }],
      categories: QUARTERS,
    }),
    ui.Chart({
      label: "Platform share",
      variant: "donut",
      series: [{ id: "share", label: "Share", data: [60, 40] }],
      categories: ["Browser", "Phone"],
    }),
    ui.Labels(
      { locale: "ar", applyDirection: true },
      ui.Chart({ label: "From the right", variant: "bar", ...values }),
    ),
  ]);
}
