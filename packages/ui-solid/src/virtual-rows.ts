import {
  NO_ROWS,
  type RowScroller,
  type RowWindow,
  rowOffsets,
  rowWindowStyle,
  viewWindow,
} from "@acme/ui-core";
import type { JSX } from "@solidjs/web";
import { type Accessor, createEffect, createMemo, createSignal, onCleanup } from "solid-js";

/** The rows a list draws, and what its list element takes for the ones it leaves out. */
export type VirtualRows<Option> = {
  /** The options to draw, and where the first of them is among them all. */
  items: Accessor<readonly Option[]>;
  start: Accessor<number>;
  before: Accessor<number>;
  after: Accessor<number>;
  /** The room of the rows left out, for the list element. None for a list that draws them all. */
  style: Accessor<JSX.CSSProperties | undefined>;
  /** For a row's `aria-setsize`, which says how many rows there are when not all are drawn. */
  count: Accessor<number | undefined>;
};

const NO_OFFSETS = new Float64Array(1);

const sameWindow = (a: RowWindow, b: RowWindow) =>
  a.start === b.start && a.end === b.end && a.before === b.before && a.after === b.after;

/**
 * The rows of `options` that a list draws: all of them, or with `virtual` (`isVirtual`) the ones
 * in view while the list is `shown`, and none while it is not. `scroller` follows the element
 * the list scrolls in, which `element` returns once the list is drawn, and `rows` selects the
 * rows in it.
 */
export function createVirtualRows<Option>(
  scroller: RowScroller,
  virtual: Accessor<boolean>,
  options: Accessor<readonly Option[]>,
  shown: Accessor<boolean>,
  element: () => HTMLElement | undefined,
  rows: string,
): VirtualRows<Option> {
  const [view, setView] = createSignal(scroller.view());
  onCleanup(scroller.subscribe(() => setView(scroller.view())));
  // Memos, so that what follows them runs when they change: `shown` usually reads the machine's
  // api, which changes with every step of the highlight, and the view changes with every scroll.
  const active = createMemo(() => virtual() && shown());
  const heights = createMemo(() => view().heights);
  const offsets = createMemo(() => (virtual() ? rowOffsets(options(), heights()) : NO_OFFSETS));
  const drawn = createMemo(
    (): RowWindow =>
      !virtual()
        ? { start: 0, end: options().length, before: 0, after: 0 }
        : active()
          ? viewWindow(offsets(), view())
          : NO_ROWS,
    { equals: sameWindow },
  );
  createEffect(active, (isActive) => {
    if (!isActive) return;
    const target = element();
    return target ? scroller.attach(target, rows) : undefined;
  });
  createEffect(
    () => [active(), offsets(), drawn()] as const,
    ([isActive, laidOut, window]) => {
      if (isActive) scroller.drawn(laidOut, window);
    },
  );
  return {
    items: createMemo(() => (virtual() ? options().slice(drawn().start, drawn().end) : options())),
    start: () => drawn().start,
    before: () => drawn().before,
    after: () => drawn().after,
    style: createMemo(() =>
      virtual() ? (rowWindowStyle(drawn()) as JSX.CSSProperties) : undefined,
    ),
    count: () => (virtual() ? options().length : undefined),
  };
}
