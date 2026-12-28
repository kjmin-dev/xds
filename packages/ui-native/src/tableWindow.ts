// Which rows of a long Table are drawn: those near the view of the scroll view they are in, with the
// room of the others kept, so that the table is as tall as if they were all there. Kept apart from
// React Native so that Node's tests can hold it.

/** How many rows a table has before it draws only those near the view. SwiftUI's has as many. */
export const WINDOWED_ROWS_FROM = 100;

/**
 * A window starts and ends on a multiple of this many rows, so that a scroll draws again once in so
 * many rows and not at each one.
 */
const STEP = 10;

/** The rows drawn first, before anything is measured. */
export const FIRST_ROWS: RowsWindow = { start: 0, end: 2 * STEP };

/** About a row of one line, until the first rows are measured, which is before they are seen. */
const UNMEASURED = 44;

/** The rows from `start` up to `end`. */
export type RowsWindow = { readonly start: number; readonly end: number };

export type RowHeights = {
  /**
   * Where each of the rows `ids` starts, from the top of the first, and last the height of them
   * all. A row that was never drawn counts as tall as those drawn first are on average.
   */
  offsets: (ids: readonly string[]) => Float64Array;
  /** Takes the heights of rows that are drawn. Returns whether they are the first ones. */
  measure: (rows: Iterable<readonly [id: string, height: number]>) => boolean;
  /** Forgets them, for columns of other widths, in which other texts wrap. */
  clear: () => void;
};

/** The heights of a table's rows, as far as they have been drawn. */
export function createRowHeights(): RowHeights {
  const heights = new Map<string, number>();
  // Of the first rows measured, and kept: a new average would move every row under those that were
  // never drawn, while a person reads them.
  let usual: number | undefined;
  // What was worked out last, which a scroll asks for at each frame.
  let known: { ids: readonly string[]; offsets: Float64Array } | undefined;
  return {
    offsets(ids) {
      if (known?.ids === ids) return known.offsets;
      const offsets = new Float64Array(ids.length + 1);
      let top = 0;
      ids.forEach((id, index) => {
        top += heights.get(id) ?? usual ?? UNMEASURED;
        offsets[index + 1] = top;
      });
      known = { ids, offsets };
      return offsets;
    },
    measure(rows) {
      let sum = 0;
      let count = 0;
      for (const [id, height] of rows) {
        // Nothing has a height in a screen that is not shown.
        if (height <= 0) continue;
        if (heights.get(id) !== height) {
          heights.set(id, height);
          known = undefined;
        }
        sum += height;
        count += 1;
      }
      if (usual !== undefined || count === 0) return false;
      usual = sum / count;
      return true;
    },
    clear() {
      heights.clear();
      usual = undefined;
      known = undefined;
    },
  };
}

/** The last row that starts by `y`. */
function rowAt(offsets: Float64Array, y: number): number {
  let low = 0;
  let high = offsets.length - 2;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if ((offsets[middle] ?? 0) <= y) low = middle;
    else high = middle - 1;
  }
  return low;
}

/**
 * The rows to draw for a view `height` tall that starts `top` under the top of the first row: those
 * in it, and as many again before and after it, for the time it takes to draw others as it scrolls.
 */
export function rowsNear(offsets: Float64Array, top: number, height: number): RowsWindow {
  const count = offsets.length - 1;
  const start = Math.floor(rowAt(offsets, top - height) / STEP) * STEP;
  const end = Math.ceil((rowAt(offsets, top + 2 * height) + 1) / STEP) * STEP;
  return { start: Math.min(start, count), end: Math.min(end, count) };
}

/**
 * What the table draws, in order: the rows of `near` and the one at `kept`, which stays drawn
 * wherever the table is scrolled (one with a field a person is typing in), each run with the room
 * of the rows left out before it. The last run is empty, and has the room after them all.
 */
export function drawnRuns(
  offsets: Float64Array,
  near: RowsWindow,
  kept: number | undefined,
): (RowsWindow & { room: number })[] {
  const count = offsets.length - 1;
  const start = Math.min(near.start, count);
  const end = Math.min(near.end, count);
  const runs: RowsWindow[] = [{ start, end }];
  if (kept !== undefined && kept >= 0 && kept < start) runs.unshift({ start: kept, end: kept + 1 });
  if (kept !== undefined && kept >= end && kept < count) runs.push({ start: kept, end: kept + 1 });
  runs.push({ start: count, end: count });
  let before = 0;
  return runs.map((run) => {
    const room = (offsets[run.start] ?? 0) - (offsets[before] ?? 0);
    before = run.end;
    return { ...run, room };
  });
}
