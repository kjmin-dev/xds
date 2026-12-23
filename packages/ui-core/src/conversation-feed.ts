// Where a Conversation's feed is scrolled to, and which of its messages it draws. The feed stays
// at its end while the reader is there, and a scroll up lets go of it. A long feed, one of `count`
// messages, draws only those near the view and keeps the room of the others as padding. A message
// is as tall as what it says, so its height is known only once it was drawn: the rows not drawn
// yet are laid out by an estimate, and the message the reader is at stays where it is as heights
// become known, as earlier messages are put before it, and as messages above it change.
//
// `virtual-rows.ts` does the same for the lists of a Select or a Table, whose rows have one of two
// heights and which never follow their end.

import { rowAt } from "./virtual-rows.ts";

/** How near the end a scroll down has to come, in pixels, for the feed to follow it again. */
const NEAR = 24;

/** A browser rounds scroll positions to the screen's pixels, so an end is an end within one. */
const SLACK = 1;

/** The height of a message before any has been drawn, and of the view before it has a size. */
const ROW_ESTIMATE = 96;
const VIEW_ESTIMATE = 800;

/**
 * How long a long feed has to stay at its end before it announces what arrives. Rows it draws as
 * it scrolls are new to the page and not to the reader, who would otherwise hear old messages.
 */
const LIVE_AFTER = 300;

/** A place in the feed that does not move with it: a message, and how far into it the view starts. */
export type FeedPlace = { readonly key: string; readonly index: number; readonly into: number };

/**
 * What the feed is drawn from. The feed keeps the same object up to date, and replaces it when it
 * has to be drawn again.
 */
export type FeedView = {
  /** Whether the scroll is at the feed's end. */
  readonly atBottom: boolean;
  /** Whether what a long feed adds to the page is news to announce. */
  readonly live: boolean;
  /** Whether the feed is on its way to its end, whatever the app says of `atBottom`. */
  readonly sent: boolean;
  readonly place: FeedPlace | undefined;
  readonly viewport: number;
  readonly gap: number;
  readonly estimate: number;
  readonly heights: ReadonlyMap<string, number>;
};

/** The messages a long feed draws, `start` up to `end`, and the room of those before and after. */
export type FeedLayout = {
  readonly keys: readonly string[];
  /** The top of each message; the last entry is where one more would start. */
  readonly offsets: Float64Array;
  readonly start: number;
  readonly end: number;
  readonly before: number;
  readonly after: number;
};

const at = (offsets: Float64Array, index: number) => offsets[index] ?? 0;

function feedOffsets(
  keys: readonly string[],
  { heights, estimate, gap }: Pick<FeedView, "heights" | "estimate" | "gap">,
): Float64Array {
  const offsets = new Float64Array(keys.length + 1);
  let top = 0;
  keys.forEach((key, index) => {
    offsets[index] = top;
    top += (heights.get(key) ?? estimate) + gap;
  });
  offsets[keys.length] = top;
  return offsets;
}

const feedHeight = (offsets: Float64Array, gap: number) =>
  Math.max(0, at(offsets, offsets.length - 1) - gap);

/** Where the message of `place` is now: others may have been put before it, or taken away. */
function placeIndex(keys: readonly string[], { key, index }: FeedPlace): number {
  if (keys[index] === key) return index;
  const moved = keys.indexOf(key);
  return moved >= 0 ? moved : Math.max(0, Math.min(index, keys.length - 1));
}

/** How far under the top of the first message the view starts. */
function feedTop(
  keys: readonly string[],
  offsets: Float64Array,
  view: FeedView,
  following: boolean,
): number {
  if (following) return feedHeight(offsets, view.gap) - view.viewport;
  if (!view.place || keys.length === 0) return 0;
  return at(offsets, placeIndex(keys, view.place)) + view.place.into;
}

/**
 * The messages to draw of a feed of `count`: those in view, and as much again above and below it.
 * `atBottom` is the app's word for whether the feed follows its end, which wins over the scroll's.
 */
export function layOutFeed(
  view: FeedView,
  count: number,
  itemKey: ((index: number) => string) | undefined,
  atBottom: boolean | undefined,
): FeedLayout {
  const keys = Array.from({ length: count }, (_, index) => itemKey?.(index) ?? String(index));
  const offsets = feedOffsets(keys, view);
  if (count === 0) return { keys, offsets, start: 0, end: 0, before: 0, after: 0 };
  const top = feedTop(keys, offsets, view, view.sent || (atBottom ?? view.atBottom));
  const start = rowAt(offsets, top - view.viewport);
  const end = rowAt(offsets, top + 2 * view.viewport) + 1;
  return {
    keys,
    offsets,
    start,
    end,
    before: at(offsets, start),
    // The rows drawn have no gap after the last of them.
    after: end === count ? 0 : feedHeight(offsets, view.gap) - at(offsets, end) + view.gap,
  };
}

/** The room of the messages a long feed does not draw, as the stylesheet reads it. */
export function feedLayoutStyle({ before, after }: FeedLayout): Record<string, string> {
  return { "--acme-feed-before": `${before}px`, "--acme-feed-after": `${after}px` };
}

/**
 * Whether the feed is at its end after a scroll from `before`. A scroll up lets go at once, however
 * short and whatever arrives meanwhile. Content that grew only puts the end further away, which is
 * no reason to: the feed is about to catch up with it.
 */
export function scrolledAtBottom(
  atBottom: boolean,
  before: number,
  scroll: { offset: number; content: number; viewport: number },
): boolean {
  const left = scroll.content - scroll.viewport - scroll.offset;
  if (left <= SLACK) return true;
  if (atBottom) return scroll.offset >= before - SLACK / 2;
  return scroll.offset > before && left <= NEAR;
}

/** What the component drew, and what the app asked of it. */
export type FeedDraw = {
  /** The messages of a long feed, and nothing for one that draws them all. */
  readonly layout: FeedLayout | undefined;
  /** The app's word for whether the feed follows its end. */
  readonly atBottom: boolean | undefined;
  readonly onAtBottomChange: ((atBottom: boolean) => void) | undefined;
};

/** Follows the element a feed scrolls in, for a component of any framework. */
export type ConversationFeed = {
  view: () => FeedView;
  subscribe: (listener: () => void) => () => void;
  /**
   * Follows `scroller`, whose only child `content` holds the messages, and returns what stops it.
   * With `windowed`, the children of `content` are the rows drawn, each with its place among all
   * the messages in `data-index`.
   */
  attach: (scroller: HTMLElement, content: HTMLElement, windowed: boolean) => () => void;
  /** After each draw, before the browser paints it. */
  drawn: (draw: FeedDraw) => void;
  /** Scrolls to the end, and follows it again. */
  jump: () => void;
};

type Writable<T> = { -readonly [K in keyof T]: T[K] };

export function createConversationFeed(): ConversationFeed {
  const heights = new Map<string, number>();
  let view: Writable<FeedView> = {
    atBottom: true,
    live: false,
    sent: false,
    place: undefined,
    viewport: VIEW_ESTIMATE,
    gap: 0,
    estimate: ROW_ESTIMATE,
    heights,
  };
  let draw: FeedDraw = { layout: undefined, atBottom: undefined, onAtBottomChange: undefined };
  // Of the messages as they are now, where the layout drawn has them as they were laid out.
  let offsets: Float64Array = new Float64Array(1);
  let scroller: HTMLElement | undefined;
  let content: HTMLElement | undefined;
  let observer: ResizeObserver | undefined;
  let rows = new Set<HTMLElement>();
  /** The room above the first message. */
  let lead = 0;
  /** Where the scroll was last seen or put, so that the event of our own scroll is no scroll. */
  let offset = 0;
  /** The width the rows were last measured at. */
  let width = 0;
  let estimated = false;
  let focused: Element | undefined;
  let frame: number | undefined;
  let quiet: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();

  const redraw = () => {
    // Asked before the draw, as the browser moves the focus off an element that is taken away.
    const active = document.activeElement;
    if (active && content?.contains(active)) focused = active;
    view = { ...view };
    for (const listener of listeners) listener();
  };

  const following = () => view.sent || (draw.atBottom ?? view.atBottom);

  /** The scroll reached the end or left it. */
  const setAtBottom = (atBottom: boolean) => {
    if (atBottom === view.atBottom) return;
    view.atBottom = atBottom;
    clearTimeout(quiet);
    if (!atBottom) view.live = false;
    redraw();
    announceSoon();
    draw.onAtBottomChange?.(atBottom);
  };

  const announceSoon = () => {
    clearTimeout(quiet);
    if (!scroller || !draw.layout || view.live || !view.atBottom) return;
    quiet = setTimeout(() => {
      view.live = true;
      redraw();
    }, LIVE_AFTER);
  };

  const left = (element: HTMLElement) =>
    element.scrollHeight - element.clientHeight - element.scrollTop;

  /**
   * In a feed of another width the messages have other heights. Those drawn are about to be measured
   * again; kept for the others, a height of the old width would put the reader, who scrolls into
   * that message, far from there: even back at the end.
   */
  const forgetHeights = () => {
    const drawn = new Set([...rows].map(keyOf));
    for (const key of heights.keys()) if (!drawn.has(key)) heights.delete(key);
    estimated = false;
  };

  const measureView = () => {
    // Hidden, it has no size, and comes back with the one it had.
    if (!scroller || !content || scroller.clientHeight === 0) return;
    view.viewport = scroller.clientHeight;
    if (scroller.clientWidth !== width) forgetHeights();
    width = scroller.clientWidth;
    view.gap = Number.parseFloat(getComputedStyle(content).rowGap) || 0;
    lead = Number.parseFloat(getComputedStyle(scroller).paddingTop) || 0;
  };

  /**
   * Once for a width, from its first messages: an estimate that followed every message would move
   * the scroll bar, and all the messages above, with each one drawn.
   */
  const estimateFrom = (measured: readonly number[]) => {
    if (estimated || measured.length === 0) return;
    estimated = true;
    view.estimate = measured.reduce((sum, height) => sum + height, 0) / measured.length;
  };

  const keyOf = (row: Element) => draw.layout?.keys[Number(row.getAttribute("data-index"))];

  /** Watches the rows drawn, and measures those whose height is not known. */
  const measureRows = () => {
    if (!scroller || !content || !observer || !draw.layout) return;
    for (const row of rows) {
      if (row.isConnected) continue;
      observer.unobserve(row);
      rows.delete(row);
    }
    // A feed that opens with its overlay is measured as drawn, scaled: this is by how much.
    let scale: number | undefined;
    const added: number[] = [];
    for (const row of content.children) {
      if (!(row instanceof HTMLElement)) continue;
      if (!rows.has(row)) {
        rows.add(row);
        observer.observe(row);
      }
      const key = keyOf(row);
      if (key === undefined || heights.has(key)) continue;
      scale ??= scroller.getBoundingClientRect().height / scroller.offsetHeight || 1;
      const height = row.getBoundingClientRect().height / scale;
      heights.set(key, height);
      added.push(height);
    }
    estimateFrom(added);
  };

  /** Whether the rows drawn are where they belong, and reach well past both edges of the view. */
  const isDrawn = (layout: FeedLayout) => {
    const { keys, start, end, before } = layout;
    const top = feedTop(keys, offsets, view, following());
    const margin = view.viewport / 2;
    return (
      Math.abs(before - at(offsets, start)) < SLACK / 2 &&
      (start === 0 || at(offsets, start) <= top - margin) &&
      (end === keys.length || at(offsets, end) >= top + view.viewport + margin)
    );
  };

  const keepPlace = ({ keys, start, end }: FeedLayout, top: number) => {
    if (keys.length === 0) {
      view.place = undefined;
      return;
    }
    let index = rowAt(offsets, top);
    // A scroll just past the rows drawn, as by a page, is kept from the nearest of them: the height
    // of the message it reached is a guess, and what the reader still sees would move with it.
    const edge = Math.max(start, Math.min(index, end - 1));
    if (top > 0 && end > start && Math.abs(top - at(offsets, edge)) < view.viewport) index = edge;
    view.place = { key: keys[index] ?? "", index, into: top - at(offsets, index) };
  };

  /**
   * Puts the scroll where it belongs: at the end while the feed follows it, and otherwise where the
   * message the reader is at has not moved. Asks for another draw first if other rows are needed.
   */
  const settle = (ask: () => void) => {
    // Hidden, it has no size to go by.
    if (!scroller || scroller.clientHeight === 0) return;
    const { layout } = draw;
    if (layout) {
      offsets = feedOffsets(layout.keys, view);
      if (!isDrawn(layout)) {
        ask();
        return;
      }
    }
    const follows = following();
    view.sent = false;
    if (follows) scroller.scrollTop = scroller.scrollHeight;
    else if (layout && view.place) {
      const top = feedTop(layout.keys, offsets, view, false);
      if (Math.abs(scroller.scrollTop - lead - top) > SLACK / 2) scroller.scrollTop = lead + top;
      // From the message now there, whose height is known.
      keepPlace(layout, top);
    }
    offset = scroller.scrollTop;
    if (layout && (follows || !view.place)) keepPlace(layout, offset - lead);
    const remaining = left(scroller);
    if (remaining <= SLACK) setAtBottom(true);
    else if (!follows && remaining > NEAR) setAtBottom(false);
  };

  const onScroll = () => {
    if (!scroller || scroller.clientHeight === 0) return;
    const { scrollTop, scrollHeight, clientHeight, clientWidth } = scroller;
    // A feed of another size is scrolled by the browser, to where its content now ends, and the
    // observer has yet to say so: it puts the reader back in this same frame.
    if (clientHeight !== view.viewport || clientWidth !== width) return;
    const before = offset;
    offset = scrollTop;
    const scroll = { offset, content: scrollHeight, viewport: clientHeight };
    const { layout } = draw;
    // The event of a scroll of our own says nothing new, and its place is the exact one.
    if (layout && Math.abs(offset - before) > SLACK / 2) keepPlace(layout, offset - lead);
    setAtBottom(scrolledAtBottom(view.atBottom, before, scroll));
    if (layout && !isDrawn(layout)) redraw();
  };

  /** Until the next draw, puts the rows that are on the page where the reader had them. */
  const holdPlace = () => {
    if (!scroller || !draw.layout) return;
    const { keys, start, end, before } = draw.layout;
    if (following()) scroller.scrollTop = scroller.scrollHeight;
    else if (view.place) {
      const index = placeIndex(keys, view.place);
      if (index < start || index >= end) return;
      const above = at(offsets, index) - at(offsets, start);
      scroller.scrollTop = lead + before + above + view.place.into;
    }
    offset = scroller.scrollTop;
  };

  const onResize = (entries: readonly ResizeObserverEntry[]) => {
    const measured: number[] = [];
    if (entries.some(({ target }) => target === scroller)) measureView();
    for (const { target, borderBoxSize } of entries) {
      const key = rows.has(target as HTMLElement) ? keyOf(target) : undefined;
      const height = borderBoxSize[0]?.blockSize ?? 0;
      // A row taken off the page, or hidden with the feed, has none.
      if (key === undefined || height <= 0) continue;
      heights.set(key, height);
      measured.push(height);
    }
    estimateFrom(measured);
    // In the next frame: rows added while the observer reports would be reported in it again. The
    // rows drawn reach far enough past the view for one frame.
    settle(() => {
      holdPlace();
      frame ??= requestAnimationFrame(() => {
        frame = undefined;
        redraw();
      });
    });
  };

  /** Keeps the keyboard in the feed when the message that had the focus is no longer drawn. */
  const keepFocus = () => {
    const lost = focused && !focused.isConnected;
    focused = undefined;
    if (!lost) return;
    if (!document.activeElement || document.activeElement === document.body) {
      scroller?.focus({ preventScroll: true });
    }
  };

  return {
    view: () => view,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    attach(nextScroller, nextContent, windowed) {
      scroller = nextScroller;
      content = nextContent;
      observer = new ResizeObserver(onResize);
      observer.observe(nextScroller);
      // The rows of a long feed are watched one by one.
      if (!windowed) observer.observe(nextContent);
      nextScroller.addEventListener("scroll", onScroll, { passive: true });
      measureView();
      return () => {
        nextScroller.removeEventListener("scroll", onScroll);
        observer?.disconnect();
        observer = undefined;
        rows = new Set();
        scroller = undefined;
        content = undefined;
        clearTimeout(quiet);
        if (frame !== undefined) cancelAnimationFrame(frame);
        frame = undefined;
      };
    },
    drawn(next) {
      const changed = next.layout !== undefined || next.atBottom !== draw.atBottom;
      draw = next;
      // A feed that draws all its messages tells its observer when they change.
      if (!changed) return;
      measureRows();
      keepFocus();
      settle(redraw);
      announceSoon();
    },
    jump() {
      if (!scroller) return;
      // The control goes as the feed reaches its end, and would take the focus with it. Safari gives
      // a button no focus when it is clicked, and leaves it on the page.
      const active = document.activeElement;
      if (
        !active ||
        active === document.body ||
        (!scroller.contains(active) && scroller.parentElement?.contains(active))
      ) {
        scroller.focus({ preventScroll: true });
      }
      view.sent = true;
      if (view.atBottom) redraw();
      else setAtBottom(true);
      settle(redraw);
    },
  };
}
