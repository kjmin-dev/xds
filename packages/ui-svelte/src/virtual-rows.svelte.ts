import {
  NO_ROWS,
  type RowScroller,
  type RowWindow,
  rowOffsets,
  rowWindowStyle,
  viewWindow,
} from "@acme/ui-core";

/** The rows a list draws, and what its list element takes for the ones it leaves out. */
export type VirtualRows<Option> = {
  /** The options to draw, and where the first of them is among them all. */
  readonly items: readonly Option[];
  readonly start: number;
  readonly before: number;
  readonly after: number;
  /** The room of the rows left out, for the list element. None for a list that draws them all. */
  readonly style: Record<string, string> | undefined;
  /** For a row's `aria-setsize`, which says how many rows there are when not all are drawn. */
  readonly count: number | undefined;
};

const NO_OFFSETS = new Float64Array(1);

/**
 * The rows of `options` that a list draws: all of them, or with `virtual` (`isVirtual`) the ones
 * in view while the list is `shown`, and none while it is not. `scroller` follows the element
 * the list scrolls in, which `element` returns once the list is drawn, and `rows` selects the
 * rows in it.
 */
export function createVirtualRows<Option>(
  scroller: RowScroller,
  virtual: () => boolean,
  options: () => readonly Option[],
  shown: () => boolean,
  element: () => HTMLElement | undefined,
  rows: string,
): VirtualRows<Option> {
  let view = $state.raw(scroller.view());
  $effect(() => scroller.subscribe(() => (view = scroller.view())));
  // Derived, so that what follows them runs when they change: `shown` usually reads the
  // machine's api, which changes with every step of the highlight, and the view changes with
  // every scroll, where the rows' heights do only when they are measured anew.
  const isVirtual = $derived(virtual());
  const active = $derived(isVirtual && shown());
  const heights = $derived(view.heights);
  const offsets = $derived(isVirtual ? rowOffsets(options(), heights) : NO_OFFSETS);
  const drawn = $derived.by((): RowWindow => {
    if (!isVirtual) return { start: 0, end: options().length, before: 0, after: 0 };
    return active ? viewWindow(offsets, view) : NO_ROWS;
  });
  $effect(() => {
    if (!active) return;
    const target = element();
    return target ? scroller.attach(target, rows) : undefined;
  });
  $effect(() => {
    if (active) scroller.drawn(offsets, drawn);
  });
  const items = $derived(isVirtual ? options().slice(drawn.start, drawn.end) : options());
  const style = $derived(isVirtual ? rowWindowStyle(drawn) : undefined);
  return {
    get items() {
      return items;
    },
    get start() {
      return drawn.start;
    },
    get before() {
      return drawn.before;
    },
    get after() {
      return drawn.after;
    },
    get style() {
      return style;
    },
    get count() {
      return isVirtual ? options().length : undefined;
    },
  };
}
