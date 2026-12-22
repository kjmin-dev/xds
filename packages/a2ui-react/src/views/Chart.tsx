import { Chart } from "@acme/ui";
import type { View } from "./helpers.tsx";

export const view: View<"Chart"> = ({ props }) => (
  <Chart
    label={props.label ?? ""}
    variant={props.variant}
    series={(props.series ?? []).map((s, index) => ({
      id: s.id ?? String(index),
      label: s.label ?? "",
      data: s.data ?? [],
      colorIndex: s.colorIndex,
    }))}
    categories={props.categories}
    height={props.height}
    showGrid={props.showGrid}
    showLegend={props.showLegend}
    showAxis={props.showAxis}
  />
);
