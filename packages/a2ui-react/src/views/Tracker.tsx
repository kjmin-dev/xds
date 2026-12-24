import { Tracker } from "@acme/ui";
import { items, type View } from "./helpers.tsx";

export const view: View<"Tracker"> = ({ props }) => (
  <Tracker
    label={props.label ?? ""}
    segments={items(props.segments).map((segment, index) => ({
      id: segment.id ?? String(index),
      tone: segment.tone ?? "empty",
      label: segment.label,
    }))}
    size={props.size}
  />
);
