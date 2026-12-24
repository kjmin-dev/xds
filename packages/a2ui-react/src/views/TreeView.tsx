import { TreeView } from "@acme/ui";
import { givenTexts, mapTreeNodes, type View } from "./helpers.tsx";

export const view: View<"TreeView"> = ({ props }) => (
  <TreeView
    label={props.label ?? ""}
    nodes={mapTreeNodes(props.nodes)}
    expanded={givenTexts(props.expanded)}
    selected={givenTexts(props.selected)}
    multiple={props.multiple}
    onExpandedChange={props.setExpanded}
    onSelectedChange={props.setSelected}
  />
);
