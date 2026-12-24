import { Chart } from "@acme/ui";
import { givenTexts, items, numbers, type View } from "./helpers.tsx";

export const view: View<"Chart"> = ({ props }) => (
  <Chart
    label={props.label ?? ""}
    variant={props.variant}
    series={items(props.series).map((s, index) => ({
      id: s.id ?? String(index),
      label: s.label ?? "",
      data: numbers(s.data),
      colorIndex: s.colorIndex,
    }))}
    categories={givenTexts(props.categories)}
    height={props.height}
    showGrid={props.showGrid}
    showLegend={props.showLegend}
    showAxis={props.showAxis}
  />
);
