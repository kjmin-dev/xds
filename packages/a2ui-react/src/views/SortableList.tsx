import { SortableList } from "@acme/ui";
import { items, send, type View } from "./helpers.tsx";

export const view: View<"SortableList"> = ({ props }) => (
  <SortableList
    label={props.label ?? ""}
    items={items(props.items).map((item, index) => ({
      id: item.id ?? String(index),
      label: item.label ?? "",
      description: item.description,
      disabled: item.disabled,
    }))}
    disabled={props.disabled}
    moveUpLabel={props.moveUpLabel}
    moveDownLabel={props.moveDownLabel}
    onReorder={send(props.onReorder)}
  />
);
