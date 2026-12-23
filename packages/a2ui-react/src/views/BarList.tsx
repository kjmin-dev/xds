import { BarList } from "@acme/ui";
import { report, type View } from "./helpers.tsx";

export const view: View<"BarList"> = ({ props }) => (
  <BarList
    label={props.label ?? ""}
    items={(props.items ?? []).map((item, index) => ({
      id: item.id ?? String(index),
      label: item.label ?? "",
      value: item.value ?? 0,
      formattedValue: item.formattedValue,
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
