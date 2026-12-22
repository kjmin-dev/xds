/** How a carousel's slides lie along its scroll view, which always counts from the left. */
export type CarouselLayout = {
  /** The slides it has. */
  count: number;
  /** Whether a swipe past either end reaches the other. One slide has no other end. */
  loop: boolean;
  /** Whether the first slide is the rightmost. */
  rtl: boolean;
  /** The width of a page: the carousel's own. */
  width: number;
};

/** A copy of the last slide before the first, and of the first after the last, where it loops. */
function copies({ count, loop }: Pick<CarouselLayout, "count" | "loop">): number {
  return loop && count > 1 ? 1 : 0;
}

/**
 * The pages of a carousel from left to right. `slide` is a page's place among the slides, which
 * is -1 or `count` for the copy a loop draws past either end, and `index` the slide it shows.
 */
export function carouselPages(
  layout: Pick<CarouselLayout, "count" | "loop" | "rtl">,
): { slide: number; index: number }[] {
  const { count, rtl } = layout;
  const extra = copies(layout);
  const pages = count + 2 * extra;
  return Array.from({ length: pages }, (_, page) => {
    const slide = (rtl ? pages - 1 - page : page) - extra;
    return { slide, index: (slide + count) % count };
  });
}

/** How far the scroll view is scrolled when the slide at `index` fills it. */
export function slideOffset(index: number, layout: CarouselLayout): number {
  const extra = copies(layout);
  const pages = layout.count + 2 * extra;
  return (layout.rtl ? pages - 1 - index - extra : index + extra) * layout.width;
}

/**
 * The place among the slides of the page a scroll came to rest on: -1 or `count` on a loop's
 * copy. A scroll that stopped between two pages has not come to rest, and gives `undefined`:
 * Android ends an animated scroll where the next one cuts it short, and a paged scroll that a
 * finger or a screen reader started always ends on a page.
 */
export function restingSlide(x: number, layout: CarouselLayout): number | undefined {
  const { count, rtl, width } = layout;
  if (width <= 0 || count <= 0) return undefined;
  const extra = copies(layout);
  const pages = count + 2 * extra;
  const page = Math.round(x / width);
  // A page's edge is rounded to a whole pixel, which is less than one point away.
  if (page < 0 || page >= pages || Math.abs(x - page * width) > 1) return undefined;
  return (rtl ? pages - 1 - page : page) - extra;
}

/** Whether two layouts put every slide in the same place. */
export function sameLayout(a: CarouselLayout, b: CarouselLayout): boolean {
  return a.count === b.count && a.loop === b.loop && a.rtl === b.rtl && a.width === b.width;
}

/**
 * The slide a move to the place `slide` shows: the other end's past either end of a loop, and
 * the nearest end's otherwise.
 */
export function slideIndex(slide: number, count: number, loop: boolean): number {
  if (count <= 0) return 0;
  return loop ? ((slide % count) + count) % count : Math.max(0, Math.min(count - 1, slide));
}

/**
 * What a carousel knows of its scroll view's moves. The scroll view says where a move ended and
 * not who made it, and a screen reader turns a page without a drag to tell by.
 */
export type CarouselMoves = {
  /** The place of the page the last stop was on, until the scroll view moves again. */
  stopped: number | undefined;
  /** The slides the carousel's own moves are on their way to, the latest last. */
  own: readonly number[];
};

/**
 * The carousel moves its scroll view to a slide's own page. Only for a move whose end the scroll
 * view reports: one that never ends here would later hide a person's turn to the same page.
 */
export function startOwnMove(moves: CarouselMoves, slide: number): void {
  // A scroll view that already rests there does not move, and reports nothing.
  if (moves.stopped === slide && moves.own.length === 0) return;
  moves.own = [...moves.own, slide];
}

/** The scroll view starts to move by itself: where it stops next is a stop of its own. */
export function startMomentum(moves: CarouselMoves): void {
  moves.stopped = undefined;
}

/** A finger takes the scroll view, which ends the carousel's own moves where they are. */
export function startDrag(moves: CarouselMoves): void {
  moves.stopped = undefined;
  moves.own = [];
}

/**
 * The scroll view stopped on the page at the place `slide`. Whether a person brought it there:
 * by a drag, the arrow keys or a screen reader. Neither the end of one of the carousel's own
 * moves is, which may be told after a later move began, nor the second report of one stop, which
 * Android gives after a paged swipe.
 */
export function stopIsTurn(moves: CarouselMoves, slide: number): boolean {
  const reached = moves.own.lastIndexOf(slide);
  const again = moves.stopped === slide;
  if (reached >= 0) {
    // A move cut short by the next may never tell its end, so those before this one go with it.
    moves.own = moves.own.slice(reached + 1);
  } else if (!again) {
    moves.own = [];
  }
  moves.stopped = slide;
  return reached < 0 && !again;
}
