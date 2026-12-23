import { SortableList } from "@acme/ui";
import { items, report, type View } from "./helpers.tsx";

export const view: View<"SortableList"> = ({ props }) => {
  const byId = new Map(
    items(props.items).map((item, index) => [item.id ?? String(index), item] as const),
  );
  return (
    <SortableList
      label={props.label ?? ""}
      items={[...byId].map(([id, item]) => ({
        id,
        label: item.label ?? "",
        description: item.description,
        disabled: item.disabled,
      }))}
      disabled={props.disabled}
      moveUpLabel={props.moveUpLabel}
      moveDownLabel={props.moveDownLabel}
      // The agent's own items in the new order, with what it keeps in them beside these props.
      onReorder={(ids) =>
        report(props.setItems, props.onReorder)(ids.flatMap((id) => byId.get(id) ?? []))
      }
    />
  );
};
