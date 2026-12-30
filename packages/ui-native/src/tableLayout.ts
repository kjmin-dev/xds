// Where the parts of a Table go: how wide its columns are, whether it scrolls, and what stays in
// place as it does. Kept apart from React Native so that Node's tests can hold it.
import type { IndexedColumn, TableRowSpec } from "./tableHelpers.ts";

/** How many words of a column are measured for its width: those that look the widest. */
const WORDS_MEASURED = 3;

/** About how wide a word is, in ems: enough to tell which few of a column to measure. */
export function emsOf(word: string): number {
  let ems = 0;
  for (const char of word) {
    if ((char.codePointAt(0) ?? 0) >= 0x1100) ems += 1;
    else if ("iIjlt.,:;'|!()[]".includes(char)) ems += 0.3;
    else if ("mwMW@%".includes(char)) ems += 0.9;
    else if (char >= "A" && char <= "Z") ems += 0.68;
    else ems += 0.56;
  }
  return ems;
}

/**
 * The widest words of each column's cells, the widest first by estimate. A word that comes in
 * many cells counts once, so that what is measured does not grow with the rows.
 */
export function widestWords(
  columns: readonly IndexedColumn[],
  rows: readonly TableRowSpec[],
): string[][] {
  return columns.map(({ index }) => {
    const widest: { word: string; ems: number }[] = [];
    for (const row of rows) {
      for (const word of (row.cells[index] ?? "").split(/\s+/)) {
        if (!word || widest.some((known) => known.word === word)) continue;
        const ems = emsOf(word);
        const last = widest[WORDS_MEASURED - 1];
        if (last && last.ems >= ems) continue;
        const place = widest.findIndex((known) => known.ems < ems);
        widest.splice(place === -1 ? widest.length : place, 0, { word, ems });
        if (widest.length > WORDS_MEASURED) widest.pop();
      }
    }
    return widest.map(({ word }) => word);
  });
}

/** What the component measured: the table's room, and the least each column needs. */
export type TableRoom = {
  width: number;
  /** Each as wide as its header or its widest word, with its padding. */
  columns: readonly number[];
  /** Laid out from the right. */
  rtl: boolean;
};

/** Whether two measurements lay a table out alike, so that a hair's difference draws nothing. */
export function sameRoom(a: TableRoom | undefined, b: TableRoom): boolean {
  return (
    a !== undefined &&
    Math.abs(a.width - b.width) < 0.5 &&
    a.rtl === b.rtl &&
    a.columns.length === b.columns.length &&
    a.columns.every((width, index) => Math.abs(width - (b.columns[index] ?? 0)) < 0.5)
  );
}

export type TableColumnsLayout = {
  /** The width of the rows where they are wider than the table, which then scrolls sideways. */
  across?: number;
  /**
   * The style of each column's cells. They share the width by their weights, and none is ever
   * narrower than its longest word.
   */
  cells: readonly { flex: number; minWidth?: number }[];
  /**
   * How wide what stays at the leading edge is: the expand and checkbox cells and the first
   * column. Absent when nothing stays.
   */
  pinned?: number;
};

/**
 * Lays the columns out. `leading` is the width of the cells before the first column. Where the
 * longest words do not fit side by side the table scrolls sideways and breaks none, as the web's
 * does. A first column that would fill the whole view scrolls away with the others, since
 * nothing could be read beside it.
 */
export function layoutColumns(
  weights: readonly number[],
  room: TableRoom | undefined,
  leading: number,
  stickyFirstColumn: boolean,
): TableColumnsLayout {
  if (!room || room.width <= 0 || room.columns.length !== weights.length) {
    return { cells: weights.map((flex) => ({ flex })) };
  }
  const cells = weights.map((flex, index) => ({ flex, minWidth: room.columns[index] ?? 0 }));
  const across = leading + room.columns.reduce((sum, width) => sum + width, 0);
  // A fraction of a point is the rounding of the texts' widths.
  if (across <= room.width + 0.5) return { cells };
  const pinned = leading + (room.columns[0] ?? 0);
  const stays = stickyFirstColumn && room.columns.length > 1 && pinned < room.width;
  return stays ? { across, cells, pinned } : { across, cells };
}

/** Where a header lies along its row, from the leading edge of what the table shows. */
export type HeaderSpan = { start: number; size: number };

/**
 * Where the headers of these widths lie. `leading` is the width of the cells before them, and
 * `scrolled` how far the table is scrolled from its leading edge, where a `pinned` first column
 * stays.
 */
export function headerSpans(
  widths: readonly number[],
  { leading, scrolled, pinned }: { leading: number; scrolled: number; pinned: boolean },
): HeaderSpan[] {
  let next = leading;
  return widths.map((size, index) => {
    const start = pinned && index === 0 ? next : next - scrolled;
    next += size;
    return { start, size };
  });
}

/**
 * The place a column has once its header is let go with the finger at `at`: after each of the
 * others whose middle the finger is past.
 */
export function tableDropPlace(headers: readonly HeaderSpan[], from: number, at: number): number {
  return headers.filter(({ start, size }, index) => index !== from && at > start + size / 2).length;
}

/**
 * How far a part has moved along with a scroll that would take it away: not at all before the
 * scroll reaches `from`, then with it, and no further than `room`, the end of the table. Written
 * over the arithmetic it is given, since the platform's native animations do it in their own
 * nodes.
 */
export function stuckBy<T>(
  scroll: T,
  from: T,
  room: T,
  { minus, positive }: { minus: (a: T, b: T) => T; positive: (a: T) => T },
): T {
  return minus(room, positive(minus(room, positive(minus(scroll, from)))));
}

export type PinnedRange = {
  inputRange: [number, number];
  outputRange: [number, number];
  extrapolate: "clamp";
};

/**
 * How the pinned cells follow the sideways scroll. iOS counts the scroll from the leading edge
 * in both directions; Android counts it from the left, so right to left a table opens at the
 * end of its range.
 */
export function pinnedRange(
  { across, pinned }: TableColumnsLayout,
  room: TableRoom | undefined,
  android: boolean,
): PinnedRange | undefined {
  if (!room || across === undefined || pinned === undefined) return undefined;
  const most = across - room.width;
  return {
    inputRange: [0, most],
    outputRange: !room.rtl ? [0, most] : android ? [-most, 0] : [0, -most],
    extrapolate: "clamp",
  };
}

/** What of an app's style decides whether a table has a height of its own. */
type HeightStyle = Partial<
  Record<"flex" | "flexGrow" | "flexShrink" | "height" | "maxHeight", unknown>
>;

/**
 * Whether the table scrolls its own rows, which it does when the app's style bounds its height,
 * and where its header and filters are: `above` the rows, which go under them, or `inside`,
 * where they scroll away with the rows.
 */
export function tableScroll(
  style: HeightStyle | undefined,
  stickyHeader: boolean,
): { scrolls: boolean; header: "above" | "inside" } {
  const { height, maxHeight, flex, flexGrow, flexShrink } = style ?? {};
  const scrolls =
    [height, maxHeight].some((size) => size !== undefined && size !== "auto") ||
    [flex, flexGrow, flexShrink].some((share) => typeof share === "number" && share > 0);
  return { scrolls, header: scrolls && !stickyHeader ? "inside" : "above" };
}
