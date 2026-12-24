import { DiffView } from "@acme/ui";
import { items, type View } from "./helpers.tsx";

export const view: View<"DiffView"> = ({ props }) => (
  <DiffView
    label={props.label ?? ""}
    filename={props.filename}
    layout={props.layout}
    showLineNumbers={props.showLineNumbers}
    lines={items(props.lines).map((line) => ({
      // An agent may name a line that did not change in its own way.
      type: line.type === "added" || line.type === "removed" ? line.type : "context",
      content: line.content ?? "",
      oldLine: line.oldLine,
      newLine: line.newLine,
    }))}
  />
);
