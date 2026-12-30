// How a drag scrolls what it is in: a SortableList's page, and a Table that is wider than it shows.

/** How near an edge of what scrolls the finger that drags has to be for it to scroll. */
const EDGE = 56;
/** The most it scrolls in a frame, with the finger at the edge. */
const FASTEST = 14;

/** How far to scroll in this frame for a finger at `at` between the edges `start` and `end`. */
export function edgeScroll(at: number, start: number, end: number): number {
  // Two edges closer together than that leave a middle where nothing scrolls.
  const edge = Math.min(EDGE, (end - start) / 3);
  if (edge <= 0) return 0;
  const share = (past: number) => FASTEST * Math.min(1, past / edge);
  if (at < start + edge) return -share(start + edge - at);
  if (at > end - edge) return share(at - end + edge);
  return 0;
}

/**
 * Where what is scrolled to `from` scrolls to by `by`, no further than `furthest`. A page may rest
 * before its start or past its end, under a bar it has an inset for or as it bounces, and one that
 * is there is not pulled back.
 */
export function scrollStep(from: number, by: number, furthest: number): number {
  if (by < 0) return Math.min(from, Math.max(0, from + by));
  if (by > 0) return Math.max(from, Math.min(furthest, from + by));
  return from;
}
