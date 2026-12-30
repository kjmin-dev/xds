import { Message } from "@acme/ui";
import { children, report, send, type View } from "./helpers.tsx";

export const view: View<"Message"> = ({ props, buildChild }) => (
  <Message
    role={props.role ?? "assistant"}
    content={props.content ?? ""}
    markdown={props.markdown}
    author={props.author}
    timestamp={props.timestamp}
    streaming={props.streaming}
    branchIndex={props.branchIndex}
    branchCount={props.branchCount}
    feedback={props.feedback}
    onBranchChange={report(props.setBranchIndex, props.onBranchChange)}
    onCopy={send(props.onCopy)}
    onRegenerate={send(props.onRegenerate)}
    onFeedback={props.onFeedback && report(props.setFeedback, props.onFeedback)}
  >
    {children(buildChild, props.children)}
  </Message>
);
