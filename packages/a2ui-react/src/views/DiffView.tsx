import { DiffView } from "@acme/ui";
import { items, type View } from "./helpers.tsx";

export const view: View<"DiffView"> = ({ props }) => (
  <DiffView
    label={props.label ?? ""}
    filename={props.filename}
    layout={props.layout}
    showLineNumbers={props.showLineNumbers}
    lines={items(props.lines).map((line) => ({
      type: line.type ?? "context",
      content: line.content ?? "",
      oldNumber: line.oldLine,
      newNumber: line.newLine,
    }))}
  />
);
