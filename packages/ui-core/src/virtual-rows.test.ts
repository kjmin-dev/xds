import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createRowScroller,
  isVirtualTable,
  NO_ROWS,
  pageIndex,
  revealTop,
  rowAt,
  rowOffsets,
  rowWindow,
  rowWindowStyle,
  uniformRowOffsets,
  VIRTUAL_TABLE_ROWS_FROM,
  viewWindow,
} from "./virtual-rows.ts";

const heights = { plain: 30, described: 50 };
// A thousand rows of 30, with every tenth 50: 32 000 in all.
const options = Array.from({ length: 1000 }, (_, index) =>
  index % 10 === 0 ? { description: "help" } : {},
);
const offsets = rowOffsets(options, heights);

test("offsets are where each row starts, and their last the height of all the rows", () => {
  assert.equal(offsets.length, 1001);
  assert.equal(offsets[0], 0);
  assert.equal(offsets[1], 50);
  assert.equal(offsets[2], 80);
  assert.equal(offsets[10], 320);
  assert.equal(offsets[1000], 32_000);
  assert.deepEqual([...rowOffsets([], heights)], [0]);
});

test("the row at a distance is the last that starts by it", () => {
  assert.equal(rowAt(offsets, 0), 0);
  assert.equal(rowAt(offsets, 49.9), 0);
  assert.equal(rowAt(offsets, 50), 1);
  assert.equal(rowAt(offsets, 319), 9);
  assert.equal(rowAt(offsets, -40), 0);
  assert.equal(rowAt(offsets, 1e9), 999);
  assert.equal(rowAt(rowOffsets([], heights), 10), 0);
});

test("a window holds the rows in view and some around them, and the room of the rest", () => {
  const top = rowWindow(offsets, 0, 300);
  assert.equal(top.start, 0);
  assert.equal(top.before, 0);
  // The view ends in row 9; the window on the next multiple of five, and ten rows past it.
  assert.equal(top.end, 20);
  assert.equal(top.after, 32_000 - 640);

  const middle = rowWindow(offsets, 16_000, 300);
  assert.equal(middle.start, 490);
  assert.equal(middle.end, 520);
  const drawn = (offsets[520] ?? 0) - (offsets[490] ?? 0);
  assert.equal(middle.before + middle.after + drawn, 32_000);

  const bottom = rowWindow(offsets, 31_700, 300);
  assert.equal(bottom.end, 1000);
  assert.equal(bottom.after, 0);
});

test("a window stays the same while the scroll stays within a few rows", () => {
  const before = rowWindow(offsets, 16_060, 300);
  const after = rowWindow(offsets, 16_100, 300);
  assert.deepEqual(after, before);
  assert.notDeepEqual(rowWindow(offsets, 16_460, 300), before);
});

test("a window of no rows is empty, and a view scrolled past the end draws the last rows", () => {
  assert.equal(rowWindow(rowOffsets([], heights), 0, 300), NO_ROWS);
  const past = rowWindow(offsets, 90_000, 300);
  assert.equal(past.end, 1000);
  assert.ok(past.start < 1000);
});

test("the view's own padding is taken off where it is scrolled to", () => {
  const view = { top: 16_004, viewport: 300, heights, lead: 4 };
  assert.deepEqual(viewWindow(offsets, view), rowWindow(offsets, 16_000, 300));
});

test("revealing a row moves the view the least that shows it, or centers it", () => {
  const view = { top: 1000, viewport: 300 };
  // Row 35 is 1130 to 1160, in view.
  assert.equal(revealTop(offsets, 35, view, false, 4), 1000);
  // Row 20 is 640 to 690, above: its top comes to the edge, a margin in.
  assert.equal(revealTop(offsets, 20, view, false, 4), 636);
  // Row 50 is 1600 to 1650, below: its bottom comes to the edge.
  assert.equal(revealTop(offsets, 50, view, false, 4), 1650 + 4 - 300);
  assert.equal(revealTop(offsets, 0, view, false, 4), -4);
  assert.equal(revealTop(offsets, 50, view, true, 4), 1600 - (300 - 50) / 2);
});

test("a page key moves to the furthest row that starts within a view", () => {
  // From row 10, at 320: rows start every 30 after it, and row 19 at 600.
  assert.equal(pageIndex(offsets, 10, 300, 1), 19);
  assert.equal(pageIndex(offsets, 19, 300, -1), 10);
  assert.equal(pageIndex(offsets, 3, 300, -1), 0);
  assert.equal(pageIndex(offsets, 998, 300, 1), 999);
  assert.equal(pageIndex(offsets, -1, 300, 1), 999);
  assert.equal(pageIndex(offsets, -1, 300, -1), 0);
});

test("the room of the rows left out is given to the stylesheet in pixels", () => {
  assert.deepEqual(rowWindowStyle({ start: 5, end: 9, before: 160, after: 31_000.5 }), {
    "--acme-rows-before": "160px",
    "--acme-rows-after": "31000.5px",
  });
});

test("table virtualization threshold and uniformRowOffsets work as expected", () => {
  assert.equal(VIRTUAL_TABLE_ROWS_FROM, 200);
  assert.equal(isVirtualTable(Array.from({ length: 199 })), false);
  assert.equal(isVirtualTable(Array.from({ length: 200 })), true);
  assert.deepEqual([...uniformRowOffsets(3, 40)], [0, 40, 80, 120]);
});

/**
 * A list of `count` options on a page of only what `createRowScroller` reads of one, with rows
 * of `sizes` that a check may change, `resize` for what the browser then tells of them, and
 * `reads` for the times the page was asked for a size.
 */
function fakeList(count: number, describedRow: (index: number) => boolean) {
  const all = Array.from({ length: count }, (_, index) =>
    describedRow(index) ? { description: "help" } : {},
  );
  const sizes = { plain: 30, described: 50 };
  const watched = new Set<unknown>();
  let notify: (entries: object[]) => void = () => {};
  let reads = 0;
  let shown = NO_ROWS;
  let rows: object[] = [];
  const heightOf = (index: number) => (describedRow(index) ? sizes.described : sizes.plain);
  const element = {
    scrollTop: 0,
    clientTop: 0,
    get clientHeight() {
      reads += 1;
      return 300;
    },
    get offsetHeight() {
      reads += 1;
      return 300;
    },
    getBoundingClientRect() {
      reads += 1;
      return { top: 0, height: 300 };
    },
    addEventListener() {},
    removeEventListener() {},
    querySelectorAll: () => rows,
  };
  /** The rows of `window` drawn, in place of those drawn before that are not in it. */
  const draw = (window: typeof shown) => {
    const kept = new Map(
      rows.map((row) => [(row as { index: number }).index, row as { isConnected: boolean }]),
    );
    shown = window;
    rows = Array.from({ length: window.end - window.start }, (_, offset) => {
      const index = window.start + offset;
      const before = kept.get(index);
      kept.delete(index);
      return (
        before ?? {
          index,
          isConnected: true,
          hasAttribute: () => describedRow(index),
          getBoundingClientRect() {
            reads += 1;
            let top = shown.before - element.scrollTop;
            for (let above = shown.start; above < index; above++) top += heightOf(above);
            return { top, height: heightOf(index) };
          },
        }
      );
    });
    for (const gone of kept.values()) gone.isConnected = false;
  };
  const scroller = createRowScroller();
  const list = {
    element,
    scroller,
    sizes,
    reads: () => reads,
    laidOut: () => rowOffsets(all, scroller.view().heights),
    /** Draws the rows in view and tells the scroller, as a component does. */
    render() {
      const laidOut = list.laidOut();
      const window = viewWindow(laidOut, scroller.view());
      draw(window);
      scroller.drawn(laidOut, window);
    },
    /** The browser telling of every row watched, as it does once and after a change. */
    resize() {
      notify(
        [...watched].map((target) => ({
          target,
          borderBoxSize: [
            { blockSize: target === element ? 300 : heightOf((target as { index: number }).index) },
          ],
        })),
      );
    },
    watched: () => [...watched].filter((target) => target !== element) as { index: number }[],
  };
  Object.assign(globalThis, {
    window: { innerHeight: 800 },
    ResizeObserver: class {
      constructor(callback: typeof notify) {
        notify = callback;
      }
      observe(target: unknown) {
        watched.add(target);
      }
      unobserve(target: unknown) {
        watched.delete(target);
      }
      disconnect() {
        watched.clear();
      }
    },
  });
  const detach = scroller.attach(element as unknown as HTMLElement, ".row");
  const unsubscribe = scroller.subscribe(() => list.render());
  return {
    ...list,
    end() {
      unsubscribe();
      detach();
      Reflect.deleteProperty(globalThis, "window");
      Reflect.deleteProperty(globalThis, "ResizeObserver");
    },
  };
}

test("rows are measured again when their height changes and the list's size does not", () => {
  const list = fakeList(2000, (index) => index % 7 === 0);
  try {
    list.render();
    list.resize();
    assert.deepEqual(list.scroller.view().heights, { plain: 30, described: 50 });
    // A denser page.
    list.sizes.plain = 24;
    list.sizes.described = 44;
    list.resize();
    assert.deepEqual(list.scroller.view().heights, { plain: 24, described: 44 });
    list.scroller.reveal({ index: 1999 });
    // The last row ends where the view does.
    const length = list.laidOut()[2000] ?? 0;
    assert.equal(length, 2000 * 24 + 286 * 20);
    assert.equal(list.element.scrollTop, length + 2 * list.scroller.view().lead - 300);
  } finally {
    list.end();
  }
});

test("the rows watched are drawn ones, wherever the list is scrolled to", () => {
  const list = fakeList(2000, (index) => index % 7 === 0);
  try {
    list.render();
    list.resize();
    list.scroller.reveal({ index: 1000 });
    const { start, end } = viewWindow(list.laidOut(), list.scroller.view());
    const watched = list.watched();
    assert.equal(watched.length, 2);
    for (const { index } of watched) assert.ok(index >= start && index < end, String(index));
    list.resize();
    list.sizes.plain = 24;
    list.resize();
    assert.equal(list.scroller.view().heights.plain, 24);
  } finally {
    list.end();
  }
});

test("a draw of measured rows reads no size of the page", () => {
  for (const describedRow of [() => false, () => true, (index: number) => index % 7 === 0]) {
    const list = fakeList(2000, describedRow);
    try {
      list.render();
      list.resize();
      const before = list.reads();
      list.render();
      assert.equal(list.reads(), before);
    } finally {
      list.end();
    }
  }
});
