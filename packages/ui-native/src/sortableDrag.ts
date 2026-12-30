/** Where a row of a SortableList lies, before any drag moves it. */
export type RowPlace = {
  top: number;
  height: number;
  /** A disabled row: it keeps its place in the list, and the others change places around it. */
  fixed?: boolean;
};

/**
 * The place a row dragged `by` points takes among the others. It passes a row once the edge it
 * moves towards that row with is past the row's middle, so rows of different heights change
 * places without going back and forth. The place of a fixed row is not to be had.
 */
export function dropIndex(rows: readonly RowPlace[], from: number, by: number): number {
  const held = rows[from];
  if (!held) return from;
  const top = held.top + by;
  const bottom = top + held.height;
  let to = from;
  rows.forEach((row, index) => {
    if (row.fixed) return;
    const middle = row.top + row.height / 2;
    if (index > from && middle < bottom) to = Math.max(to, index);
    if (index < from && middle > top) to = Math.min(to, index);
  });
  return to;
}

/** The next place up or down that is not a fixed row's, or `undefined` where there is none. */
export function nextPlace(
  fixed: readonly boolean[],
  from: number,
  delta: -1 | 1,
): number | undefined {
  let to = from + delta;
  while (fixed[to]) to += delta;
  return to >= 0 && to < fixed.length ? to : undefined;
}

/**
 * Which row each place has after the one at `from` moved to `to`. The rows that can move are put
 * in their new order into the places that are not a fixed row's.
 */
export function movedOrder(fixed: readonly boolean[], from: number, to: number): number[] {
  const order = fixed.map((_, index) => index);
  if (from === to || fixed[from] !== false || fixed[to] !== false) return order;
  const free = order.filter((index) => !fixed[index]);
  const rows = free.filter((index) => index !== from);
  rows.splice(free.indexOf(to), 0, from);
  free.forEach((place, at) => {
    order[place] = rows[at] ?? place;
  });
  return order;
}

/** The top of each row once the rows lie in this order, as far apart as they are now. */
export function rowTops(rows: readonly RowPlace[], order: readonly number[]): number[] {
  const [first, second] = rows;
  const gap = first && second ? second.top - first.top - first.height : 0;
  const tops = rows.map((row) => row.top);
  let top = first?.top ?? 0;
  for (const index of order) {
    tops[index] = top;
    top += (rows[index]?.height ?? 0) + gap;
  }
  return tops;
}

/** The list's ids in a new order, or `undefined` where it is the one they have. */
export function movedIds(ids: readonly string[], order: readonly number[]): string[] | undefined {
  if (order.every((row, place) => row === place)) return undefined;
  return order.flatMap((row) => ids[row] ?? []);
}
