import {
  createConversationFeed as createFeed,
  type FeedLayout,
  feedLayoutStyle,
  layOutFeed,
} from "@acme/ui-core";
import type { JSX } from "@solidjs/web";
import { type Accessor, createEffect, createMemo, createSignal, onCleanup } from "solid-js";

export type ConversationFeedOptions = {
  /** How many messages a long feed has, and nothing for one that draws them all. */
  count: Accessor<number | undefined>;
  itemKey: Accessor<((index: number) => string) | undefined>;
  /** The app's word for whether the feed is at its end, and nothing where it leaves that open. */
  atBottom: Accessor<boolean | undefined>;
  onAtBottomChange: (atBottom: boolean) => void;
  /** The element that scrolls, and the one in it that holds the messages, once they are drawn. */
  scroller: () => HTMLElement | undefined;
  messages: () => HTMLElement | undefined;
};

/** Where a Conversation's feed is, which of its messages it draws, and the way to its end. */
export type ConversationFeedState = {
  atBottom: Accessor<boolean>;
  /** Whether what is added to the feed is news to announce. */
  live: Accessor<boolean>;
  /** The messages a long feed draws, and the room of the others for the element that holds them. */
  layout: Accessor<FeedLayout | undefined>;
  style: Accessor<JSX.CSSProperties | undefined>;
  jump: () => void;
};

/** Follows a Conversation's feed (`createConversationFeed` of @acme/ui-core). */
export function createConversationFeed(options: ConversationFeedOptions): ConversationFeedState {
  const feed = createFeed();
  const [view, setView] = createSignal(feed.view());
  onCleanup(feed.subscribe(() => setView(feed.view())));
  const windowed = createMemo(() => options.count() !== undefined);
  const layout = createMemo(() => {
    const count = options.count();
    if (count === undefined) return undefined;
    return layOutFeed(view(), count, options.itemKey(), options.atBottom());
  });
  createEffect(windowed, (isWindowed) => {
    const scroller = options.scroller();
    const messages = options.messages();
    return scroller && messages ? feed.attach(scroller, messages, isWindowed) : undefined;
  });
  createEffect(
    () => [layout(), options.atBottom()] as const,
    ([laidOut, atBottom]) => {
      feed.drawn({ layout: laidOut, atBottom, onAtBottomChange: options.onAtBottomChange });
    },
  );
  return {
    atBottom: () => options.atBottom() ?? view().atBottom,
    live: () => !windowed() || view().live,
    layout,
    style: createMemo(() => {
      const laidOut = layout();
      return laidOut && (feedLayoutStyle(laidOut) as JSX.CSSProperties);
    }),
    jump: feed.jump,
  };
}
