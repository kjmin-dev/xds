export type ConversationBaseProps = {
  label: string;
  empty?: string;
  streaming?: boolean;
  atBottom?: boolean;
  jumpToLatestLabel?: string;
};

export const CONVERSATION_PARTS = {
  root: "acme-conversation",
  feed: "acme-conversation__feed",
  empty: "acme-conversation__empty",
  jump: "acme-conversation__jump",
} as const;

export function isScrolledToBottom(
  scrollTop: number,
  clientHeight: number,
  scrollHeight: number,
  threshold = 24,
): boolean {
  return scrollHeight - (scrollTop + clientHeight) <= threshold;
}
