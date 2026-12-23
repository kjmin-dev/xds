import {
  createConversationFeed as createFeed,
  type FeedLayout,
  feedLayoutStyle,
  layOutFeed,
} from "@acme/ui-core";

export type ConversationFeedOptions = {
  /** How many messages a long feed has, and nothing for one that draws them all. */
  count: () => number | undefined;
  itemKey: () => ((index: number) => string) | undefined;
  /** The app's word for whether the feed is at its end, and nothing where it leaves that open. */
  atBottom: () => boolean | undefined;
  onAtBottomChange: (atBottom: boolean) => void;
  /** The element that scrolls, and the one in it that holds the messages, once they are drawn. */
  scroller: () => HTMLElement | undefined;
  messages: () => HTMLElement | undefined;
};

/** Where a Conversation's feed is, which of its messages it draws, and the way to its end. */
export type ConversationFeedState = {
  readonly atBottom: boolean;
  /** Whether what is added to the feed is news to announce. */
  readonly live: boolean;
  /** The messages a long feed draws, and the room of the others for the element that holds them. */
  readonly layout: FeedLayout | undefined;
  readonly style: string | undefined;
  jump: () => void;
};

/** Follows a Conversation's feed (`createConversationFeed` of @acme/ui-core). */
export function createConversationFeed(options: ConversationFeedOptions): ConversationFeedState {
  const feed = createFeed();
  let view = $state.raw(feed.view());
  $effect(() => feed.subscribe(() => (view = feed.view())));
  const count = $derived(options.count());
  const windowed = $derived(count !== undefined);
  const atBottom = $derived(options.atBottom());
  const layout = $derived(
    count === undefined ? undefined : layOutFeed(view, count, options.itemKey(), atBottom),
  );
  $effect(() => {
    const scroller = options.scroller();
    const messages = options.messages();
    return scroller && messages ? feed.attach(scroller, messages, windowed) : undefined;
  });
  $effect(() => {
    feed.drawn({ layout, atBottom, onAtBottomChange: options.onAtBottomChange });
  });
  return {
    get atBottom() {
      return atBottom ?? view.atBottom;
    },
    get live() {
      return !windowed || view.live;
    },
    get layout() {
      return layout;
    },
    get style() {
      return (
        layout &&
        Object.entries(feedLayoutStyle(layout))
          .map(([name, value]) => `${name}: ${value}`)
          .join("; ")
      );
    },
    jump: feed.jump,
  };
}
