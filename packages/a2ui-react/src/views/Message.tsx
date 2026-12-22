import { Message } from "@acme/ui";
import { children, send, type View } from "./helpers.tsx";

export const view: View<"Message"> = ({ props, buildChild }) => (
  <Message
    role={props.role ?? "assistant"}
    content={props.content ?? ""}
    author={props.author}
    timestamp={props.timestamp}
    streaming={props.streaming}
    branchIndex={props.branchIndex}
    branchCount={props.branchCount}
    feedback={props.feedback}
    onBranchChange={props.onBranchChange ? () => void props.onBranchChange?.() : undefined}
    onCopy={send(props.onCopy)}
    onRegenerate={send(props.onRegenerate)}
    onFeedback={props.onFeedback ? () => void props.onFeedback?.() : undefined}
  >
    {children(buildChild, props.children)}
  </Message>
);
