import {
  createConversationFeed,
  type FeedLayout,
  feedLayoutStyle,
  layOutFeed,
} from "@acme/ui-core";
import {
  type CSSProperties,
  type RefObject,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

export type ConversationFeedOptions = {
  /** How many messages a long feed has, and nothing for one that draws them all. */
  count: number | undefined;
  itemKey: ((index: number) => string) | undefined;
  /** The app's word for whether the feed is at its end, and nothing where it leaves that open. */
  atBottom: boolean | undefined;
  onAtBottomChange: ((atBottom: boolean) => void) | undefined;
};

/** Where a Conversation's feed is, which of its messages it draws, and the way to its end. */
export type ConversationFeedState = {
  /** For the element that scrolls, and for the one in it that holds the messages. */
  scrollerRef: RefObject<HTMLDivElement | null>;
  messagesRef: RefObject<HTMLDivElement | null>;
  atBottom: boolean;
  /** Whether what is added to the feed is news to announce. */
  live: boolean;
  /** The messages a long feed draws, and the room of the others for the element that holds them. */
  layout: FeedLayout | undefined;
  style: CSSProperties | undefined;
  jump: () => void;
};

/** Follows a Conversation's feed (`createConversationFeed`). */
export function useConversationFeed({
  count,
  itemKey,
  atBottom,
  onAtBottomChange,
}: ConversationFeedOptions): ConversationFeedState {
  const [feed] = useState(createConversationFeed);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const view = useSyncExternalStore(feed.subscribe, feed.view, feed.view);
  const windowed = count !== undefined;
  const layout = useMemo(
    () => (count === undefined ? undefined : layOutFeed(view, count, itemKey, atBottom)),
    [view, count, itemKey, atBottom],
  );
  // Before the browser paints, so a feed is never seen away from where it belongs.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const messages = messagesRef.current;
    return scroller && messages ? feed.attach(scroller, messages, windowed) : undefined;
  }, [feed, windowed]);
  useLayoutEffect(() => {
    feed.drawn({ layout, atBottom, onAtBottomChange });
  }, [feed, layout, atBottom, onAtBottomChange]);
  return {
    scrollerRef,
    messagesRef,
    atBottom: atBottom ?? view.atBottom,
    live: !windowed || view.live,
    layout,
    style: layout && (feedLayoutStyle(layout) as CSSProperties),
    jump: feed.jump,
  };
}
