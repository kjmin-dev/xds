import { arrowDown } from "@acme/tokens/icons";
import {
  CONVERSATION_PARTS,
  type ConversationBaseProps,
  classes,
  isControlled,
  rootPart,
} from "@acme/ui-core";
import { createMemo, type Element, For, Show } from "solid-js";
import { createConversationFeed } from "./conversation-feed.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type ConversationProps = ConversationBaseProps &
  RootProps & {
    /** The messages of a short feed, all drawn. */
    children?: Element;
    /** The message at a place of a long feed, counted from the oldest. */
    renderItem?: (index: number) => Element;
    /** Called after the jump control scrolled the feed to its end. */
    onJumpToLatest?: () => void;
    /** Called when the scroll reaches the feed's end and when it leaves it. */
    onAtBottomChange?: (atBottom: boolean) => void;
  };

const ROOT = rootPart("Conversation");

/**
 * A feed of messages that stays at the newest one while the reader is there. A scroll up lets go
 * of it, and a control then offers the way back.
 *
 * Give a short feed its messages as `children`, and a long one `count` and `renderItem`: it draws
 * the messages near the ones in view. Give either a height, or a parent that has one.
 */
export function Conversation(props: ConversationProps) {
  const labels = useLabels();
  let scroller: HTMLDivElement | undefined;
  let messages: HTMLDivElement | undefined;
  const feed = createConversationFeed({
    count: () => (props.renderItem ? (props.count ?? 0) : undefined),
    itemKey: () => props.itemKey,
    atBottom: () => (isControlled(props, "atBottom") ? Boolean(props.atBottom) : undefined),
    onAtBottomChange: (atBottom) => props.onAtBottomChange?.(atBottom),
    scroller: () => scroller,
    messages: () => messages,
  });
  const start = createMemo(() => feed.layout()?.start ?? 0);
  // By key, so that a message stays the same element as others are put before it.
  const drawn = createMemo(() => {
    const layout = feed.layout();
    return layout ? layout.keys.slice(layout.start, layout.end) : [];
  });
  const windowed = createMemo(() => feed.layout() !== undefined);
  const empty = () => (
    <Show when={props.empty}>{(text) => <div class={CONVERSATION_PARTS.empty}>{text()}</div>}</Show>
  );

  return (
    <div
      {...rootAttributes(props)}
      class={classes(ROOT, props.class)}
      style={props.style}
      data-streaming={props.streaming ? "true" : "false"}
      data-at-bottom={feed.atBottom() ? "true" : "false"}
      data-windowed={windowed() ? "" : undefined}
    >
      <div
        ref={(element) => (scroller = element)}
        role="log"
        aria-live={feed.live() ? "polite" : "off"}
        aria-label={props.label}
        aria-busy={props.streaming ? "true" : undefined}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the keyboard scrolls it
        tabindex={0}
        class={CONVERSATION_PARTS.feed}
      >
        <div
          ref={(element) => (messages = element)}
          class={CONVERSATION_PARTS.messages}
          style={feed.style()}
        >
          <Show
            when={windowed()}
            fallback={
              <Show when={props.children} fallback={empty()}>
                {props.children}
              </Show>
            }
          >
            <For each={drawn()} fallback={empty()}>
              {(_, place) => {
                const index = createMemo(() => start() + place());
                return (
                  <div data-index={index()} class={CONVERSATION_PARTS.row}>
                    {props.renderItem?.(index())}
                  </div>
                );
              }}
            </For>
          </Show>
        </div>
      </div>
      <Show when={!feed.atBottom()}>
        <button
          type="button"
          class={CONVERSATION_PARTS.jump}
          onClick={() => {
            feed.jump();
            props.onJumpToLatest?.();
          }}
        >
          <Icon icon={arrowDown} size="sm" />
          <span>{props.jumpToLatestLabel ?? labels().jumpToLatest}</span>
        </button>
      </Show>
    </div>
  );
}
