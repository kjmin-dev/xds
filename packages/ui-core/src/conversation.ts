/** Conversation's props in every framework, short of its messages and its callbacks. */
export type ConversationBaseProps = {
  /** Names the feed for assistive technology. */
  label: string;
  /** Shown in place of the messages while there are none. */
  empty?: string;
  /** A message is arriving: the feed is busy, for assistive technology. */
  streaming?: boolean;
  /**
   * Whether the feed is at its end, which it then follows. Leave it out for a feed that goes by
   * its own scroll position.
   */
  atBottom?: boolean;
  /** The text of the control that goes to the end. The `jumpToLatest` label unless set. */
  jumpToLatestLabel?: string;
  /** How many messages `renderItem` draws. A long feed draws only those near the ones in view. */
  count?: number;
  /**
   * What tells a message from the others, by its place. With it the feed keeps its place when
   * earlier messages are put before those it has.
   */
  itemKey?: (index: number) => string;
};

export const CONVERSATION_PARTS = {
  root: "acme-conversation",
  feed: "acme-conversation__feed",
  messages: "acme-conversation__messages",
  row: "acme-conversation__row",
  empty: "acme-conversation__empty",
  jump: "acme-conversation__jump",
} as const;
