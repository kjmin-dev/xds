// A list draws all its rows, and a list of ten thousand options takes a quarter of a second to
// open and two frames for each step of the highlight, most of it the browser laying out rows
// nobody sees. From `VIRTUAL_ROWS_FROM` options a Select's or a Combobox's list draws only the
// rows in view and a few around them, with the room of the others kept as padding, so the list
// scrolls as if they were all there. A row is one line or, with a description, two, and never
// wraps, so where each row is follows from the two heights, which are measured from the rows
// drawn. The names a CommandPalette writes over its groups are rows of a third height. The machine moves the highlight and searches by typing in the options, not in the page,
// so both reach a row that is not drawn; `reveal` then scrolls to it.

import { size, space, typography } from "@acme/tokens";

/**
 * How many options a list has before it draws only the rows in view. Under it every row is in
 * the page, as before: it opens within a frame, and a screen reader's cursor can walk all of it.
 */
export const VIRTUAL_ROWS_FROM = 500;

/**
 * How many rows a Table has before it draws only the rows in view (matching GPUI's
 * `VIRTUAL_PARTS_ROWS_FROM`, since each table row draws multiple cells).
 */
export const VIRTUAL_TABLE_ROWS_FROM = 200;

/**
 * How many props the cache of a list's rows keeps (`createItemPropsCache`), for a list that may
 * draw only the rows in view: it goes through all its rows as it scrolls, and would keep the
 * props of every one. A list under `VIRTUAL_ROWS_FROM` draws all its rows, and asks for the
 * props of two parts of each on every draw, so the cache holds that many and as many again.
 */
export const VIRTUAL_ROW_PROPS_KEPT = 4 * VIRTUAL_ROWS_FROM;

/** Rows drawn beyond each edge of the view, so a scroll shows rows before the next draw. */
const OVERSCAN = 10;

/**
 * A window starts and ends on a multiple of this many rows, so that a scroll draws again once in
 * so many rows and not at each one. Less than `OVERSCAN`, which covers the rows in between.
 */
const STEP = 5;

/**
 * The height of a row of one line, of a row with a description under its label and, in a list that
 * writes them among its rows, of the name of a group.
 */
export type RowHeights = {
  readonly plain: number;
  readonly described: number;
  readonly heading?: number;
};

type RowKind = keyof RowHeights;

/** What a row is laid out by: whether it has a second line, or is the name of a group. */
type RowContent = { readonly description?: string | undefined; readonly heading?: string };

function rowKind(option: unknown, heights: RowHeights): RowKind {
  if (option === null || typeof option !== "object") return "plain";
  const { description, heading } = option as RowContent;
  // Only of a list that has such rows: an app's own data may have a field of that name.
  if (heights.heading !== undefined && heading !== undefined) return "heading";
  return description ? "described" : "plain";
}

/**
 * Where each row starts, from the top of the first: `offsets[index]` is the top of a row, and
 * the last entry, one past the rows, is the height of them all.
 */
export function rowOffsets(options: readonly unknown[], heights: RowHeights): Float64Array {
  const offsets = new Float64Array(options.length + 1);
  let top = 0;
  let index = 0;
  for (const option of options) {
    offsets[index] = top;
    top += heights[rowKind(option, heights)] ?? heights.plain;
    index += 1;
  }
  offsets[index] = top;
  return offsets;
}

/** Where each row starts when every row shares the same height. */
export function uniformRowOffsets(count: number, height: number): Float64Array {
  const offsets = new Float64Array(count + 1);
  for (let index = 0; index <= count; index += 1) {
    offsets[index] = index * height;
  }
  return offsets;
}

const at = (offsets: Float64Array, index: number) => offsets[index] ?? 0;

/** The row that holds `y`, a distance from the top of the first row: the last that starts by it. */
export function rowAt(offsets: Float64Array, y: number): number {
  let low = 0;
  let high = offsets.length - 2;
  if (high < 0) return 0;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (at(offsets, middle) <= y) low = middle;
    else high = middle - 1;
  }
  return low;
}

/**
 * The rows to draw, `start` up to `end`, and the room the rows before and after them take, which
 * the list keeps as padding.
 */
export type RowWindow = {
  readonly start: number;
  readonly end: number;
  readonly before: number;
  readonly after: number;
};

export const NO_ROWS: RowWindow = { start: 0, end: 0, before: 0, after: 0 };

/** The rows in a view `viewport` tall that starts `top` below the top of the first row. */
export function rowWindow(offsets: Float64Array, top: number, viewport: number): RowWindow {
  const count = offsets.length - 1;
  if (count <= 0) return NO_ROWS;
  const first = Math.floor(rowAt(offsets, top) / STEP) * STEP;
  const last = Math.ceil((rowAt(offsets, top + viewport) + 1) / STEP) * STEP;
  const start = Math.max(0, first - OVERSCAN);
  const end = Math.min(count, last + OVERSCAN);
  return { start, end, before: at(offsets, start), after: at(offsets, count) - at(offsets, end) };
}

/**
 * Where a view has to start to show the row at `index`: in the middle of it (`center`, as a list
 * opens on its chosen option), or moved the least that brings the whole row in, `margin` from the
 * edge, and not at all when it is in already.
 */
export function revealTop(
  offsets: Float64Array,
  index: number,
  view: { top: number; viewport: number },
  center: boolean,
  margin: number,
): number {
  const rowTop = at(offsets, index);
  const rowBottom = at(offsets, index + 1);
  if (center) return rowTop - (view.viewport - (rowBottom - rowTop)) / 2;
  if (rowTop - margin < view.top) return rowTop - margin;
  if (rowBottom + margin > view.top + view.viewport) return rowBottom + margin - view.viewport;
  return view.top;
}

/**
 * The row PageDown (`direction` 1) or PageUp (-1) moves the highlight to from the row at `index`,
 * as `pageTarget` finds it among the rows of a list that draws them all: the furthest that starts
 * no more than a view away, and the last or the first when no row is highlighted.
 */
export function pageIndex(
  offsets: Float64Array,
  index: number,
  viewport: number,
  direction: 1 | -1,
): number {
  const last = offsets.length - 2;
  if (index < 0) return direction === 1 ? last : 0;
  const limit = at(offsets, index) + direction * viewport;
  const row = rowAt(offsets, limit);
  if (direction === 1) return row;
  // Up, the first row that starts at the limit or after it.
  return Math.min(last, at(offsets, row) < limit ? row + 1 : row);
}

/** The padding that stands for the rows a window leaves out, as the stylesheet reads it. */
export function rowWindowStyle(window: RowWindow): Record<string, string> {
  return {
    "--acme-rows-before": `${window.before}px`,
    "--acme-rows-after": `${window.after}px`,
  };
}

/**
 * What a list's scroller says of itself, which the rows to draw follow from: how far it is
 * scrolled, how tall it is, how tall its rows are, and how far under its top the first row
 * starts (`lead`, the padding around the rows).
 */
export type RowView = {
  readonly top: number;
  readonly viewport: number;
  readonly heights: RowHeights;
  readonly lead: number;
};

/** The rows to draw for `view`, among the rows laid out as `offsets`. */
export function viewWindow(offsets: Float64Array, view: RowView): RowWindow {
  return rowWindow(offsets, view.top - view.lead, view.viewport);
}

/** Whether a list of `options` draws only the rows in view. */
export function isVirtual(options: readonly unknown[]): boolean {
  return options.length >= VIRTUAL_ROWS_FROM;
}

/** Whether a table of `rows` draws only the rows in view. */
export function isVirtualTable(rows: readonly unknown[]): boolean {
  return rows.length >= VIRTUAL_TABLE_ROWS_FROM;
}

/**
 * The option a page key moves the highlight to, for `keepListKeys`, in a list that draws only
 * the rows in view: from the option of value `highlighted`, a view on (`RowScroller.page`).
 */
export function pageRowValue(
  scroller: RowScroller,
  options: readonly { readonly value: string; readonly disabled?: boolean | undefined }[],
  highlighted: string | null,
  direction: 1 | -1,
): string | undefined {
  const index =
    highlighted === null ? -1 : options.findIndex((option) => option.value === highlighted);
  let target = scroller.page(index, direction);
  // On to one that can be chosen, or back where there is none further on.
  while (options[target]?.disabled) target += direction;
  if (!options[target]) {
    target = scroller.page(index, direction);
    while (options[target]?.disabled) target -= direction;
  }
  return options[target]?.value;
}

/**
 * Follows the element a virtual list scrolls in, for a component of any framework: `view` is
 * what the component draws from, and `subscribe` tells it when to draw again, which is when the
 * rows in view change and not on every pixel scrolled.
 */
export type RowScroller = {
  /** The same object until the rows to draw change. */
  view: () => RowView;
  subscribe: (listener: () => void) => () => void;
  /** Follows `scroller` while the list is shown, and returns what stops it. */
  attach: (scroller: HTMLElement, rows: string) => () => void;
  /**
   * After each draw: the offsets and the window the rows were drawn from. Measures the rows, as
   * a first draw has only the tokens' sizes to go by, and a touch screen's rows are taller.
   */
  drawn: (offsets: Float64Array, window: RowWindow) => void;
  /** Scrolls to the row at `index`, which need not be drawn. Zag's `scrollToIndexFn`. */
  reveal: (details: { index: number; immediate?: boolean | undefined }) => void;
  /** The row a page key moves the highlight to from the row at `index` (`pageIndex`). */
  page: (index: number, direction: 1 | -1) => number;
};

const plain = Math.max(size.pointer.listRowCompact, size.pointer.targetMin);

/** A row's sizes before any is drawn: the tokens', for a pointer. */
const TOKEN_HEIGHTS: RowHeights = {
  plain,
  described: Math.max(
    plain,
    2 * space[1] + typography.detail.lineHeight + typography.footnote.lineHeight,
  ),
};

/** Sizes are compared this closely: a measure of a fraction of a pixel must not draw again. */
const same = (a: number, b: number) => Math.abs(a - b) < 0.05;

/** Options for `createRowScroller`. */
export type RowScrollerOptions = {
  /** Initial row height in px before the first row is measured. */
  rowHeight?: number;
  /** The same for a list whose rows are not a Select's, with the gap between two rows. */
  heights?: RowHeights;
  /** For a list with a gap between its rows (`row-gap`), which then counts to their heights. */
  gaps?: boolean;
  /**
   * When true, tracks the nearest vertically scrollable ancestor (or `window`) when the attached
   * element does not scroll vertically itself — used by `Table`.
   */
  followAncestor?: boolean;
};

function findScrollAncestor(element: HTMLElement): HTMLElement | Window {
  let node: HTMLElement | null = element;
  while (node) {
    const overflowY = getComputedStyle(node).overflowY;
    // Note: CSS computes `overflow-y` to `auto` whenever `overflow-x: auto` is set (as on
    // `.acme-table`), so require actual vertical overflow (`scrollHeight > clientHeight`) to avoid
    // binding to a horizontal-only frame.
    if (
      node.clientHeight > 0 &&
      (overflowY === "scroll" ||
        ((overflowY === "auto" || overflowY === "overlay") &&
          node.scrollHeight > node.clientHeight + 1))
    ) {
      return node;
    }
    node = node.parentElement;
  }
  return window;
}

/**
 * Zag's `scrollToIndexFn` for a list that draws all of its rows. Zag would scroll the list box, and
 * what scrolls here is the surface around it.
 */
export function revealRow(details: {
  immediate?: boolean | undefined;
  getElement: () => HTMLElement | null;
}): void {
  const reveal = (row: HTMLElement | null) => {
    row?.scrollIntoView({
      block: details.immediate ? "center" : "nearest",
      // At once, whatever `scroll-behavior` the page asks for: a held key goes on to the next row.
      behavior: "instant",
    });
  };
  const row = details.getElement();
  reveal(row);
  if (!details.immediate) return;
  // A Combobox asks as it opens, before the list is as high as the window allows. A key may have
  // moved the highlight by then.
  requestAnimationFrame(() => {
    if (row?.hasAttribute("data-highlighted")) reveal(row);
  });
}

export function createRowScroller(options?: RowScrollerOptions): RowScroller {
  const initialHeights: RowHeights =
    options?.rowHeight !== undefined
      ? { plain: options.rowHeight, described: options.rowHeight }
      : (options?.heights ?? TOKEN_HEIGHTS);
  const followAncestor = options?.followAncestor === true;
  // Until the scroller has a size, the tallest it could be: a first draw then has rows to
  // measure, whatever room the list is given.
  let view: RowView = {
    top: 0,
    viewport: typeof window === "undefined" ? 0 : window.innerHeight,
    heights: initialHeights,
    lead: options?.rowHeight !== undefined ? 0 : space[1],
  };
  let offsets: Float64Array = new Float64Array(1);
  let shown = NO_ROWS;
  let element: HTMLElement | undefined;
  let scrollTarget: HTMLElement | Window | undefined;
  let rowSelector = "";
  let observer: ResizeObserver | undefined;
  let measured = false;
  let measuredKinds = new Set<RowKind>();
  // One drawn row of each kind, whose height is watched: a density, a theme or a font size
  // changes the rows' heights and need not change the list's own size.
  let samples = new Map<RowKind, HTMLElement>();
  let sampleHeights = new WeakMap<Element, number>();
  // A row to scroll to that could not be reached yet: the list was hidden, or its rows not yet
  // measured, so the place worked out for it was only close.
  let wanted: { index: number; center: boolean } | undefined;
  const listeners = new Set<() => void>();

  const set = (next: RowView) => {
    view = next;
    for (const listener of listeners) listener();
  };

  // A list is placed a frame after it opens, and until then nothing bounds its height: it is as
  // tall as all its rows, which is no view to draw rows for. No list is taller than the window.
  const viewportOf = (scroller: HTMLElement) => Math.min(scroller.clientHeight, window.innerHeight);

  const readScrollMetrics = (): { top: number; viewport: number } | null => {
    if (!element) return null;
    if (followAncestor && scrollTarget) {
      if (scrollTarget === window) {
        const rect = element.getBoundingClientRect();
        return { top: Math.max(0, -rect.top), viewport: window.innerHeight };
      }
      const container = scrollTarget as HTMLElement;
      if (container.clientHeight === 0) return null;
      const containerRect = container.getBoundingClientRect();
      const elementRect = element.getBoundingClientRect();
      return {
        top: Math.max(0, containerRect.top - elementRect.top),
        viewport: viewportOf(container),
      };
    }
    if (element.clientHeight === 0) return null;
    return { top: element.scrollTop, viewport: viewportOf(element) };
  };

  /** Takes the scroller's place and size, and tells the component if other rows are in view. */
  const follow = () => {
    const metrics = readScrollMetrics();
    if (!metrics) return;
    const next = { ...view, top: metrics.top, viewport: metrics.viewport };
    const rows = viewWindow(offsets, next);
    if (rows.start === shown.start && rows.end === shown.end && next.viewport === view.viewport) {
      return;
    }
    set(next);
  };

  const scrollToWanted = () => {
    if (!wanted || !element || element.clientHeight === 0) return;
    const { index, center } = wanted;
    if (index < 0 || index > offsets.length - 2) {
      wanted = undefined;
      return;
    }
    const viewport = viewportOf(element);
    const top = element.scrollTop - view.lead;
    // The margin is the padding around the rows, so the first row scrolls the list to its top.
    element.scrollTop = view.lead + revealTop(offsets, index, { top, viewport }, center, view.lead);
    if (measured) wanted = undefined;
    follow();
  };

  /** The index of the row under the pointer, if it is on one. */
  const pointedRow = (): number | undefined => {
    const rows = [...(element?.querySelectorAll(rowSelector) ?? [])];
    const drawnAt = rows.findIndex((row) => row.matches(":hover"));
    return drawnAt < 0 ? undefined : shown.start + drawnAt;
  };

  // A row with a description points at it, or says of itself what it is (`data-row`), which is how
  // the kinds are told apart.
  const kindOf = (row: HTMLElement): RowKind => {
    if (row.hasAttribute("aria-describedby")) return "described";
    const kind = row.hasAttribute("data-row") ? row.getAttribute("data-row") : null;
    return kind === "heading" || kind === "described" ? kind : "plain";
  };

  /** Watches a drawn row of each kind, in place of one that has gone as the list scrolled. */
  const sampleRows = () => {
    if (!element || !observer) return;
    const missing = [...measuredKinds].filter((kind) => samples.get(kind)?.isConnected !== true);
    if (missing.length === 0) return;
    for (const [kind, row] of samples) {
      if (row.isConnected) continue;
      observer.unobserve(row);
      samples.delete(kind);
    }
    for (const row of element.querySelectorAll<HTMLElement>(rowSelector)) {
      const kind = kindOf(row);
      if (samples.has(kind)) continue;
      samples.set(kind, row);
      observer.observe(row);
      if (missing.every((wantedKind) => samples.has(wantedKind))) break;
    }
  };

  /**
   * Whether a watched row has another height than it had. Compared with itself, not with the
   * height the rows are laid out by: rows of a table may differ, and another one comes to be
   * watched as the list scrolls.
   */
  const sampleResized = (entries: readonly ResizeObserverEntry[]) => {
    let resized = false;
    const watched = new Set<Element>(samples.values());
    for (const { target, borderBoxSize } of entries) {
      if (!watched.has(target)) continue;
      const height = borderBoxSize[0]?.blockSize ?? 0;
      // Nothing while the list is hidden.
      if (height === 0) continue;
      const before = sampleHeights.get(target);
      sampleHeights.set(target, height);
      if (before !== undefined && !same(before, height)) resized = true;
    }
    return resized;
  };

  const forgetMeasures = () => {
    measured = false;
    measuredKinds = new Set();
  };

  /**
   * Measures the rows drawn, and tells the component if they are not as they were laid out.
   * Returns whether it did: the next draw then scrolls to the row that was asked for.
   */
  const measure = (): boolean => {
    if (!element || (!followAncestor && element.clientHeight === 0)) return false;
    const found = new Map<RowKind, number>();
    let gap = 0;
    let lead = view.lead;
    let first = true;
    const scroller = element.getBoundingClientRect();
    // A list grows as it opens, and its boxes are measured as drawn, scaled: this is by how much.
    const scale = element.offsetHeight > 0 ? scroller.height / element.offsetHeight || 1 : 1;
    for (const row of element.querySelectorAll<HTMLElement>(rowSelector)) {
      const box = row.getBoundingClientRect();
      if (box.height === 0) continue;
      if (first) {
        if (!followAncestor) {
          // From the top of what scrolls, inside the border, to the first row drawn, less the
          // room of the rows before it.
          lead =
            (box.top - scroller.top) / scale -
            element.clientTop +
            element.scrollTop -
            at(offsets, shown.start);
        } else {
          lead = 0;
        }
        if (options?.gaps && row.parentElement) {
          gap = Number.parseFloat(getComputedStyle(row.parentElement).rowGap) || 0;
        }
        first = false;
      }
      const kind = kindOf(row);
      if (!found.has(kind)) found.set(kind, box.height / scale + gap);
      if (found.size === Object.keys(view.heights).length) break;
    }
    if (first) return false;
    measured = true;
    for (const kind of found.keys()) measuredKinds.add(kind);
    sampleRows();
    const heights: RowHeights = { ...view.heights, ...Object.fromEntries(found) };
    if (
      [...found].every(([kind, height]) => same(height, view.heights[kind] ?? 0)) &&
      same(lead, view.lead)
    ) {
      scrollToWanted();
      return false;
    }
    set({ ...view, ...readScrollMetrics(), heights, lead });
    return true;
  };

  return {
    view: () => view,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    attach(scroller, rows) {
      element = scroller;
      rowSelector = rows;
      scrollTarget = followAncestor ? findScrollAncestor(scroller) : scroller;
      const onScroll = () => follow();
      scrollTarget.addEventListener("scroll", onScroll, { passive: true });
      if (followAncestor) window.addEventListener("resize", onScroll, { passive: true });
      // Shown, and given its room, after it is attached: a list is placed a frame after it opens.
      const resizes = new ResizeObserver((entries) => {
        if (sampleResized(entries)) {
          forgetMeasures();
          if (measure()) return;
        }
        scrollToWanted();
        follow();
      });
      observer = resizes;
      resizes.observe(scroller);
      if (followAncestor && scrollTarget instanceof HTMLElement && scrollTarget !== scroller) {
        resizes.observe(scrollTarget);
      }
      follow();
      return () => {
        scrollTarget?.removeEventListener("scroll", onScroll);
        if (followAncestor) window.removeEventListener("resize", onScroll);
        resizes.disconnect();
        if (element === scroller) {
          element = undefined;
          scrollTarget = undefined;
          observer = undefined;
        }
        wanted = undefined;
        forgetMeasures();
        samples = new Map();
        sampleHeights = new WeakMap();
        // The list is made anew when it opens again, and starts at its top: drawn for the place it
        // was left at, its first rows would be measured for others.
        if (view.top !== 0) set({ ...view, top: 0 });
      };
    },
    drawn(nextOffsets, nextShown) {
      offsets = nextOffsets;
      shown = nextShown;
      if (measured) {
        // Nothing of the page is read here, as most draws change only which rows are drawn, and
        // a size read just after them would lay the page out at once.
        sampleRows();
        const known = [...measuredKinds].map((kind) => view.heights[kind] ?? 0);
        let allKnown = true;
        for (let index = nextShown.start; allKnown && index < nextShown.end; index += 1) {
          const height = at(nextOffsets, index + 1) - at(nextOffsets, index);
          allKnown = known.some((measuredHeight) => same(height, measuredHeight));
        }
        if (allKnown) {
          scrollToWanted();
          return;
        }
      }
      measure();
    },
    reveal({ index, immediate }) {
      // Zag centers the highlighted row once a list that opens is placed. The person may be on a
      // row by then, which is the highlighted one: it stays under the pointer, or a press that has
      // begun on it would end on another.
      if (immediate && pointedRow() === index) return;
      wanted = { index, center: immediate === true };
      scrollToWanted();
    },
    page: (index, direction) => pageIndex(offsets, index, view.viewport, direction),
  };
}
