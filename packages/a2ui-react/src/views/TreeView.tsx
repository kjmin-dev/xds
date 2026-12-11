import { TreeView } from "@acme/ui";
import { mapTreeNodes, type View } from "./helpers.tsx";

export const view: View<"TreeView"> = ({ props }) => (
  <TreeView
    label={props.label ?? ""}
    nodes={mapTreeNodes(props.nodes ?? [])}
    expanded={props.expanded}
    selected={props.selected}
    multiple={props.multiple}
    onExpandedChange={props.setExpanded}
    onSelectedChange={props.setSelected}
  />
);
