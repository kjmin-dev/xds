import { arrowDown } from "@acme/tokens/icons";
import {
  CONVERSATION_PARTS,
  type ConversationBaseProps,
  classes,
  isControlled,
  isScrolledToBottom,
  rootPart,
} from "@acme/ui-core";
import { createEffect, createSignal, type Element, Show } from "solid-js";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type ConversationProps = ConversationBaseProps &
  RootProps & {
    children?: Element;
    onJumpToLatest?: () => void;
  };

const ROOT = rootPart("Conversation");

export function Conversation(props: ConversationProps) {
  const labels = useLabels();
  const [uncontrolledAtBottom, setUncontrolledAtBottom] = createSignal(true);
  const atBottom = () =>
    isControlled(props, "atBottom") ? Boolean(props.atBottom) : uncontrolledAtBottom();
  const streaming = () => Boolean(props.streaming);
  let feedEl: HTMLDivElement | undefined;

  createEffect(
    () => [streaming(), atBottom(), props.children] as const,
    ([isStreaming, bottom]) => {
      if (!isStreaming || !bottom || !feedEl) return;
      feedEl.scrollTop = feedEl.scrollHeight;
    },
  );

  const handleScroll = () => {
    if (isControlled(props, "atBottom") || !feedEl) return;
    setUncontrolledAtBottom(
      isScrolledToBottom(feedEl.scrollTop, feedEl.clientHeight, feedEl.scrollHeight),
    );
  };

  const handleJump = () => {
    if (feedEl) feedEl.scrollTop = feedEl.scrollHeight;
    if (!isControlled(props, "atBottom")) setUncontrolledAtBottom(true);
    props.onJumpToLatest?.();
  };

  return (
    <div
      {...rootAttributes(props)}
      class={classes(ROOT, props.class)}
      style={props.style}
      data-streaming={streaming() ? "true" : "false"}
      data-at-bottom={atBottom() ? "true" : "false"}
    >
      <div
        ref={(el) => {
          feedEl = el;
        }}
        role="log"
        aria-live="polite"
        aria-label={props.label}
        aria-busy={streaming() ? "true" : undefined}
        class={CONVERSATION_PARTS.feed}
        onScroll={handleScroll}
      >
        <Show
          when={props.children}
          fallback={
            <Show when={props.empty}>
              {(empty) => <div class={CONVERSATION_PARTS.empty}>{empty()}</div>}
            </Show>
          }
        >
          {props.children}
        </Show>
      </div>
      <Show when={!atBottom()}>
        <button type="button" class={CONVERSATION_PARTS.jump} onClick={handleJump}>
          <Icon icon={arrowDown} size="sm" />
          <span>{props.jumpToLatestLabel ?? labels().jumpToLatest}</span>
        </button>
      </Show>
    </div>
  );
}
