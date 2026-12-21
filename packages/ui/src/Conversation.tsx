import { arrowDown } from "@acme/tokens/icons";
import {
  CONVERSATION_PARTS,
  type ConversationBaseProps,
  classes,
  isControlled,
  isScrolledToBottom,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";

export type ConversationProps = ConversationBaseProps &
  RootProps & {
    children?: ReactNode;
    onJumpToLatest?: () => void;
  };

/** Scrollable feed for agent and user messages with stick-to-bottom and jump-to-latest control. */
export function Conversation(props: ConversationProps) {
  const labels = useLabels();
  const {
    label,
    empty,
    streaming = false,
    jumpToLatestLabel,
    children,
    onJumpToLatest,
    className,
    style,
  } = props;
  const controlled = isControlled(props, "atBottom");
  const [uncontrolledAtBottom, setUncontrolledAtBottom] = useState(true);
  const atBottom = controlled ? Boolean(props.atBottom) : uncontrolledAtBottom;
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!streaming || !atBottom) return;
    const node = feedRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [streaming, atBottom, children]);

  const handleScroll = () => {
    if (controlled) return;
    const node = feedRef.current;
    if (!node) return;
    setUncontrolledAtBottom(
      isScrolledToBottom(node.scrollTop, node.clientHeight, node.scrollHeight),
    );
  };

  const handleJump = () => {
    const node = feedRef.current;
    if (node) node.scrollTop = node.scrollHeight;
    if (!controlled) setUncontrolledAtBottom(true);
    onJumpToLatest?.();
  };

  return (
    <div
      {...rootAttributes(props)}
      className={classes(rootPart("Conversation"), className)}
      style={style}
      data-streaming={streaming ? "true" : "false"}
      data-at-bottom={atBottom ? "true" : "false"}
    >
      <div
        ref={feedRef}
        role="log"
        aria-live="polite"
        aria-label={label}
        aria-busy={streaming || undefined}
        className={CONVERSATION_PARTS.feed}
        onScroll={handleScroll}
      >
        {children ?? (empty ? <div className={CONVERSATION_PARTS.empty}>{empty}</div> : null)}
      </div>
      {!atBottom && (
        <button type="button" className={CONVERSATION_PARTS.jump} onClick={handleJump}>
          <Icon icon={arrowDown} size="sm" />
          <span>{jumpToLatestLabel ?? labels.jumpToLatest}</span>
        </button>
      )}
    </div>
  );
}
