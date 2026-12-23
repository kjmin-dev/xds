import { ToolCall } from "@acme/ui";
import { given, report, type View } from "./helpers.tsx";

export const view: View<"ToolCall"> = ({ props }) => (
  <ToolCall
    name={props.name ?? ""}
    status={props.status ?? "pending"}
    input={props.input}
    output={props.output}
    durationMs={props.durationMs}
    {...given({ open: props.open })}
    defaultOpen={props.defaultOpen}
    onOpenChange={report(props.setOpen, props.onOpenChange)}
  />
);
