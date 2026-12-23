import { Conversation } from "@acme/ui";
import { children, given, send, type View } from "./helpers.tsx";

export const view: View<"Conversation"> = ({ props, buildChild }) => (
  <Conversation
    label={props.label ?? ""}
    empty={props.empty}
    streaming={props.streaming}
    {...given({ atBottom: props.atBottom })}
    jumpToLatestLabel={props.jumpToLatestLabel}
    onJumpToLatest={send(props.onJumpToLatest)}
  >
    {children(buildChild, props.children)}
  </Conversation>
);
