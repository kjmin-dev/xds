// What a Conversation decides from its scroll view's events: whether it follows the newest
// message, which messages of a long feed it hands to the list, and which it says aloud. The
// scroll view only reports where it is, never who moved it there.

/** What the scroll view reports of itself, in points from the top. */
export type FeedMetrics = { offset: number; content: number; viewport: number };

/** Whether the feed follows its newest message, and what it last heard from the scroll view. */
export type FeedFollow = FeedMetrics & {
  atBottom: boolean;
  /** Whether a finger is on the feed. Moved under one, the feed would jump in the hand. */
  held: boolean;
  /**
   * Whether a scroll to the end is on its way. A long list draws and measures rows as it goes,
   * and keeping their place moves it back, which is then no scroll of the reader's.
   */
  arriving: boolean;
};

/** A feed opens on its newest message. */
export const FOLLOWING: FeedFollow = {
  offset: 0,
  content: 0,
  viewport: 0,
  atBottom: true,
  held: false,
  arriving: false,
};

/** How near the end a scroll down has to come for the feed to follow again. */
const NEAR = 24;
/** Offsets and heights are rounded to whole pixels, so an end is an end within a point. */
const SLACK = 1;

const distance = ({ offset, content, viewport }: FeedMetrics) => content - viewport - offset;

/**
 * The scroll view moved. A scroll up lets go at once, however short and whatever arrives
 * meanwhile. Content that grew only puts the end further away, which is no reason to: the feed is
 * about to catch up with it.
 */
export function feedScrolled(follow: FeedFollow, metrics: FeedMetrics): FeedFollow {
  const left = distance(metrics);
  if (follow.arriving) {
    const there = left <= SLACK;
    return { ...follow, ...metrics, atBottom: follow.atBottom || there, arriving: !there };
  }
  const up = metrics.offset < follow.offset - SLACK / 2;
  const down = metrics.offset > follow.offset;
  const atBottom = follow.atBottom
    ? !(up && left > SLACK)
    : left <= SLACK || (down && left <= NEAR);
  return { ...follow, ...metrics, atBottom };
}

/**
 * The content or the room for it changed its height. `following` is whether the feed is to stay
 * at the end, which is the app's word where it gives one. A feed that is not, and has its end out
 * of sight, is not at the bottom.
 */
export function feedResized(
  follow: FeedFollow,
  size: Partial<Pick<FeedMetrics, "content" | "viewport">>,
  following: boolean,
): FeedFollow {
  const next = { ...follow, ...size };
  // Before both heights are known, nothing says where the end is.
  if (next.viewport <= 0) return next;
  if (following) {
    // Content that got lower leaves the scroll view past its end, and it comes back by itself.
    const past = !next.held && next.offset > 0 && distance(next) < -SLACK;
    return past ? { ...next, arriving: true } : next;
  }
  if (distance(next) <= NEAR) return next;
  return { ...next, atBottom: false };
}

/** The feed was told to scroll to its end, which `jump` says the reader asked for. */
export function feedSentToEnd(follow: FeedFollow, jump = false): FeedFollow {
  const next = { ...follow, arriving: distance(follow) > SLACK };
  return jump ? { ...next, atBottom: true, held: false } : next;
}

/** A finger took the feed, or let go of it. One that takes it ends a scroll to the end. */
export function feedHeld(follow: FeedFollow, held: boolean): FeedFollow {
  return { ...follow, held, arriving: follow.arriving && !held };
}

/** Whether the feed has to scroll to its end now to keep it in view. */
export function catchesUp(follow: FeedFollow, following: boolean): boolean {
  return following && !follow.held && follow.viewport > 0 && distance(follow) > SLACK;
}

/** Whether a scroll event shows a scroll to the end moved back, which stops it short. */
export function sentBack(before: FeedFollow, after: FeedFollow): boolean {
  return after.arriving && after.offset < before.offset;
}

/** How many messages a long feed opens with, and how many earlier ones it adds at a time. */
export const FEED_PAGE = 20;

/**
 * The messages of a long feed that its list has been given: those from `start` to the end. A list
 * can only open on its last row once it has measured every row above, so it is given the last page
 * of them, and the page before as the reader nears its top.
 */
export type FeedRange = {
  start: number;
  count: number;
  /** The key of the message at `start`, which finds it again when others are put before it. */
  first: string | undefined;
};

export function feedFrom(
  start: number,
  count: number,
  keyOf: (index: number) => string,
): FeedRange {
  const at = Math.max(0, Math.min(start, count));
  return { start: at, count, first: at < count ? keyOf(at) : undefined };
}

/** The range after the feed changed: the same messages and those after them. */
export function feedChanged(
  range: FeedRange,
  count: number,
  keyOf: (index: number) => string,
): FeedRange {
  const { start, first } = range;
  if (first === undefined) {
    return count === range.count ? range : feedFrom(count - FEED_PAGE, count, keyOf);
  }
  const holds = (index: number) => index >= 0 && index < count && keyOf(index) === first;
  if (holds(start)) return count === range.count ? range : { ...range, count };
  // As many places on as there are more messages, before it is looked for one by one.
  const moved = start + count - range.count;
  if (holds(moved)) return { start: moved, count, first };
  for (let index = 0; index < count; index++) {
    if (holds(index)) return { start: index, count, first };
  }
  return feedFrom(count - FEED_PAGE, count, keyOf);
}

/** Whether the list needs the page before: less than a screen of messages is left above. */
export function wantsEarlier(range: FeedRange, follow: FeedFollow): boolean {
  if (range.start === 0 || follow.viewport <= 0 || follow.content <= 0) return false;
  // A feed at its end may not have been told yet that it scrolled there.
  const above = follow.atBottom ? follow.content - follow.viewport : follow.offset;
  return above < follow.viewport;
}

/** What of the feed a screen reader has been told. */
export type FeedVoice = {
  /** Whether the feed has been drawn: what it opened with is not news. */
  opened: boolean;
  /** The key of the last message said. */
  said: string | undefined;
};

/**
 * Whether to say the newest message now: once, when it is complete. Said while it streams, it
 * would begin again at every word.
 */
export function saysMessage(voice: FeedVoice, key: string, streaming: boolean): boolean {
  if (streaming || voice.said === key) return false;
  voice.said = key;
  return voice.opened;
}
