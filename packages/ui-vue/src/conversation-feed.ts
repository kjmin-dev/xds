import {
  createConversationFeed,
  type FeedLayout,
  feedLayoutStyle,
  layOutFeed,
} from "@acme/ui-core";
import { computed, type ComputedRef, onScopeDispose, shallowRef, watch } from "vue";

export type ConversationFeedOptions = {
  /** How many messages a long feed has, and nothing for one that draws them all. */
  count: () => number | undefined;
  itemKey: () => ((index: number) => string) | undefined;
  /** The app's word for whether the feed is at its end, and nothing where it leaves that open. */
  atBottom: () => boolean | undefined;
  onAtBottomChange: (atBottom: boolean) => void;
  /** The element that scrolls, and the one in it that holds the messages, once they are drawn. */
  scroller: () => HTMLElement | null;
  messages: () => HTMLElement | null;
};

/** Where a Conversation's feed is, which of its messages it draws, and the way to its end. */
export type ConversationFeedState = {
  atBottom: ComputedRef<boolean>;
  /** Whether what is added to the feed is news to announce. */
  live: ComputedRef<boolean>;
  /** The messages a long feed draws, and the room of the others for the element that holds them. */
  layout: ComputedRef<FeedLayout | undefined>;
  style: ComputedRef<Record<string, string> | undefined>;
  jump: () => void;
};

/** Follows a Conversation's feed (`createConversationFeed`). */
export function useConversationFeed(options: ConversationFeedOptions): ConversationFeedState {
  const feed = createConversationFeed();
  const view = shallowRef(feed.view());
  onScopeDispose(feed.subscribe(() => (view.value = feed.view())));
  const windowed = computed(() => options.count() !== undefined);
  const layout = computed(() => {
    const count = options.count();
    if (count === undefined) return undefined;
    return layOutFeed(view.value, count, options.itemKey(), options.atBottom());
  });
  // Once the feed is drawn, and before the browser paints it.
  watch(
    [options.scroller, options.messages, windowed] as const,
    ([scroller, messages, isWindowed], _, onCleanup) => {
      if (scroller && messages) onCleanup(feed.attach(scroller, messages, isWindowed));
    },
    { flush: "post", immediate: true },
  );
  watch(
    [layout, options.atBottom, options.scroller] as const,
    ([laidOut, atBottom]) => {
      feed.drawn({ layout: laidOut, atBottom, onAtBottomChange: options.onAtBottomChange });
    },
    { flush: "post", immediate: true },
  );
  return {
    atBottom: computed(() => options.atBottom() ?? view.value.atBottom),
    live: computed(() => !windowed.value || view.value.live),
    layout,
    style: computed(() => layout.value && feedLayoutStyle(layout.value)),
    jump: feed.jump,
  };
}
