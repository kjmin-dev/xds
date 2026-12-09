import {
  NO_ROWS,
  type RowScroller,
  type RowWindow,
  rowOffsets,
  rowWindowStyle,
  viewWindow,
} from "@acme/ui-core";
import { type CSSProperties, useLayoutEffect, useMemo, useSyncExternalStore } from "react";

/** The rows a list draws, and what its list element takes for the ones it leaves out. */
export type VirtualRows<Option> = {
  /** The options to draw, and where the first of them is among them all. */
  items: readonly Option[];
  start: number;
  before: number;
  after: number;
  /** The room of the rows left out, for the list element. None for a list that draws them all. */
  style: CSSProperties | undefined;
  /** For a row's `aria-setsize`, which says how many rows there are when not all are drawn. */
  count: number | undefined;
};

const NO_OFFSETS = new Float64Array(1);

/**
 * The rows of `options` that a list draws: all of them, or with `virtual` (`isVirtual`) the ones
 * in view while the list is `shown`, and none while it is not. `scroller` follows the element
 * the list scrolls in, which `element` returns once the list is drawn, and `rows` selects the
 * rows in it.
 */
export function useVirtualRows<Option>(
  scroller: RowScroller,
  virtual: boolean,
  options: readonly Option[],
  shown: boolean,
  element: () => HTMLElement | null,
  rows: string,
): VirtualRows<Option> {
  const view = useSyncExternalStore(scroller.subscribe, scroller.view, scroller.view);
  const offsets = useMemo(
    () => (virtual ? rowOffsets(options, view.heights) : NO_OFFSETS),
    [virtual, options, view.heights],
  );
  const drawn: RowWindow = !virtual
    ? { start: 0, end: options.length, before: 0, after: 0 }
    : shown
      ? viewWindow(offsets, view)
      : NO_ROWS;
  const { start, end, before, after } = drawn;
  // Before the browser paints, so a list that opens scrolled shows the rows it is scrolled to.
  useLayoutEffect(() => {
    if (!virtual || !shown) return;
    const target = element();
    return target ? scroller.attach(target, rows) : undefined;
    // `element` reads a ref, which holds the same element for as long as the list is mounted.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [scroller, virtual, shown, rows]);
  useLayoutEffect(() => {
    if (virtual && shown) scroller.drawn(offsets, { start, end, before, after });
  }, [scroller, virtual, shown, offsets, start, end, before, after]);
  const style = useMemo(
    () => (virtual ? (rowWindowStyle({ start, end, before, after }) as CSSProperties) : undefined),
    [virtual, start, end, before, after],
  );
  // A list that draws them all draws the options it was given, not a copy made at each draw.
  const items = useMemo(
    () => (virtual ? options.slice(start, end) : options),
    [virtual, options, start, end],
  );
  return { items, start, before, after, style, count: virtual ? options.length : undefined };
}
