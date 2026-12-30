import assert from "node:assert/strict";
import { test } from "node:test";
import {
  headerSpans,
  layoutColumns,
  pinnedRange,
  stuckBy,
  tableDropPlace,
  tableScroll,
  widestWords,
} from "./tableLayout.ts";

const COLUMNS = [
  { column: { key: "name", label: "Name" }, index: 0 },
  { column: { key: "city", label: "City" }, index: 2 },
];

test("the words measured are the few that may be a column's widest, each once", () => {
  const rows = [
    { id: "1", cells: ["Ada Lovelace", "hidden-and-very-long", "서울특별시"] },
    { id: "2", cells: ["Ada Lovelace", "", "illicit"] },
    { id: "3", cells: ["Grace\nHopper", "", ""] },
    { id: "4", cells: ["Wolfeschlegelsteinhausen Jr."] },
  ];
  assert.deepEqual(widestWords(COLUMNS, rows), [
    ["Wolfeschlegelsteinhausen", "Lovelace", "Hopper"],
    // Five syllables are wider than seven narrow letters.
    ["서울특별시", "illicit"],
  ]);
});

const room = { width: 300, columns: [120, 90, 80], rtl: false };

// behavior: Table.wordsStayWhole
test("no column is narrower than its longest word, and the table scrolls where they do not fit", () => {
  const fits = layoutColumns([10, 1, 1], room, 0, true);
  // By weights alone the last two would get 25 points each.
  assert.deepEqual(fits.cells, [
    { flex: 10, minWidth: 120 },
    { flex: 1, minWidth: 90 },
    { flex: 1, minWidth: 80 },
  ]);
  assert.equal(fits.across, undefined);
  assert.equal(fits.pinned, undefined, "nothing scrolls, so nothing has to stay");

  const wide = layoutColumns([10, 1, 1], { ...room, width: 280 }, 0, false);
  assert.equal(wide.across, 290);
  assert.equal(layoutColumns([10, 1, 1], room, 32, false).across, 322, "with the expand cells");
});

test("columns share the width by weight while nothing is measured, or other columns were", () => {
  const unmeasured = { cells: [{ flex: 2 }, { flex: 3 }] };
  assert.deepEqual(layoutColumns([2, 3], undefined, 0, true), unmeasured);
  assert.deepEqual(layoutColumns([2, 3], room, 0, true), unmeasured);
});

/** Where a scroll of `at` moves what a range describes, as Animated interpolates it. */
function moved(range: ReturnType<typeof pinnedRange>, at: number): number {
  if (!range) return 0;
  const [from, to] = range.inputRange;
  const [start, end] = range.outputRange;
  const share = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return start + share * (end - start);
}

// behavior: Table.firstColumnStays
test("the first column follows the sideways scroll with the cells before it", () => {
  const narrow = { ...room, width: 200 };
  const layout = layoutColumns([1, 1, 1], narrow, 32, true);
  assert.equal(layout.pinned, 152);
  const range = pinnedRange(layout, narrow, false);
  // The rows are 322 wide in 200: 122 to scroll. A pull past either edge takes the column along.
  for (const [at, by] of [
    [-20, 0],
    [0, 0],
    [60, 60],
    [122, 122],
    [140, 122],
  ] as const) {
    assert.equal(moved(range, at), by);
  }
  assert.equal(
    pinnedRange(layoutColumns([1, 1, 1], narrow, 32, false), narrow, false),
    undefined,
    "it scrolls away unless it is told to stay",
  );
});

test("right to left the first column stays at the right, however the platform counts", () => {
  const rtl = { ...room, width: 200, rtl: true };
  const layout = layoutColumns([1, 1, 1], rtl, 32, true);
  // iOS starts at 0, at the right.
  const ios = pinnedRange(layout, rtl, false);
  assert.deepEqual([moved(ios, 0), moved(ios, 122)].map(Math.abs), [0, 122]);
  assert.equal(moved(ios, 60), -60);
  // Android starts at the end of its range, with the right edge in view.
  const android = pinnedRange(layout, rtl, true);
  assert.equal(moved(android, 122), 0);
  assert.equal(moved(android, 62), -60);
});

test("a first column as wide as the view does not stay, or nothing else could be read", () => {
  const narrow = { ...room, width: 110 };
  assert.equal(layoutColumns([1, 1, 1], narrow, 0, true).pinned, undefined);
});

// behavior: Table.headerStaysInItsScroll
test("the header is over the rows a table scrolls itself, or among them", () => {
  for (const style of [{ height: 240 }, { maxHeight: 240 }, { maxHeight: "50%" }, { flex: 1 }]) {
    assert.deepEqual(tableScroll(style, true), { scrolls: true, header: "above" });
    assert.deepEqual(tableScroll(style, false), { scrolls: true, header: "inside" });
  }
  for (const style of [undefined, {}, { height: "auto" }, { flex: 0 }]) {
    assert.equal(tableScroll(style, true).scrolls, false, "the page scrolls it");
  }
});

// behavior: Table.headerStaysInPage
test("in a page the header stays at the top from where it is reached to the last row", () => {
  const numbers = {
    minus: (a: number, b: number) => a - b,
    positive: (a: number) => Math.max(0, a),
  };
  // The table starts 500 down the page, and its rows are 900 high under the header.
  for (const [at, by] of [
    [-40, 0],
    [0, 0],
    [500, 0],
    [740, 240],
    [1400, 900],
    [2000, 900],
  ] as const) {
    assert.equal(stuckBy(at, 500, 900, numbers), by);
  }
  assert.equal(stuckBy(700, 500, 0, numbers), 0, "a table without rows has nowhere to go");
});

test("a column is let go after those whose middle the finger is past", () => {
  const headers = headerSpans([100, 40, 200], { leading: 0, scrolled: 0, pinned: false });
  const from = (index: number, at: number) => tableDropPlace(headers, index, at);
  assert.deepEqual(
    [10, 119, 121, 239, 241, 999].map((at) => from(0, at)),
    [0, 0, 1, 1, 2, 2],
  );
  assert.deepEqual(
    [-5, 49, 51, 119, 300].map((at) => from(2, at)),
    [0, 0, 1, 1, 2],
  );
});

test("the headers go with the scroll, but for a first column that stays", () => {
  const starts = (scrolled: number, pinned: boolean) =>
    headerSpans([100, 40, 200], { leading: 32, scrolled, pinned }).map(({ start }) => start);
  assert.deepEqual(starts(0, false), [32, 132, 172]);
  assert.deepEqual(starts(50, false), [-18, 82, 122]);
  assert.deepEqual(starts(50, true), [32, 82, 122]);
});
