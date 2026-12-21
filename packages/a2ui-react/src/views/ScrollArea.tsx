import { ScrollArea } from "@acme/ui";
import { children, type View } from "./helpers.tsx";

export const view: View<"ScrollArea"> = ({ props, buildChild }) => (
  <ScrollArea
    label={props.label ?? ""}
    orientation={props.orientation}
    fadeEdges={props.fadeEdges}
    maxHeight={props.maxHeight}
  >
    {children(buildChild, props.children)}
  </ScrollArea>
);
