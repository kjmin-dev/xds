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
