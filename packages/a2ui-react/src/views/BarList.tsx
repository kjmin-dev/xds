import { BarList } from "@acme/ui";
import { items, report, type View } from "./helpers.tsx";

export const view: View<"BarList"> = ({ props }) => (
  <BarList
    label={props.label ?? ""}
    items={items(props.items).map((item, index) => ({
      id: item.id ?? String(index),
      label: item.label ?? "",
      // A value that is no number has no bar, and says that it has none as a chart's table does.
      ...(typeof item.value === "number"
        ? { value: item.value, formattedValue: item.formattedValue }
        : { value: 0, formattedValue: item.formattedValue ?? "–" }),
    }))}
    max={props.max}
    tone={props.tone}
    size={props.size}
    showValues={props.showValues}
    sort={props.sort}
    // Its rows are buttons only where a press says something to the agent.
    onSelect={props.onSelect && report(props.setChosenId, props.onSelect)}
  />
);
