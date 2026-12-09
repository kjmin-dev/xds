import {
  NO_ROWS,
  type RowScroller,
  type RowWindow,
  rowOffsets,
  rowWindowStyle,
  viewWindow,
} from "@acme/ui-core";
import { computed, type ComputedRef, onScopeDispose, shallowRef, watch } from "vue";

/** The rows a list draws, and what its list element takes for the ones it leaves out. */
export type VirtualRows<Option> = {
  /** The options to draw, and where the first of them is among them all. */
  items: ComputedRef<readonly Option[]>;
  start: ComputedRef<number>;
  before: ComputedRef<number>;
  after: ComputedRef<number>;
  /** The room of the rows left out, for the list element. None for a list that draws them all. */
  style: ComputedRef<Record<string, string> | undefined>;
  /** For a row's `aria-setsize`, which says how many rows there are when not all are drawn. */
  count: ComputedRef<number | undefined>;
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
  virtual: () => boolean,
  options: () => readonly Option[],
  shown: () => boolean,
  element: () => HTMLElement | null | undefined,
  rows: string,
): VirtualRows<Option> {
  const view = shallowRef(scroller.view());
  onScopeDispose(scroller.subscribe(() => (view.value = scroller.view())));
  const active = computed(() => virtual() && shown());
  // On its own, so that the offsets are worked out again when a row's height is measured anew,
  // and not at each scroll, which changes the view.
  const heights = computed(() => view.value.heights);
  const offsets = computed(() => (virtual() ? rowOffsets(options(), heights.value) : NO_OFFSETS));
  const drawn = computed((): RowWindow =>
    !virtual()
      ? { start: 0, end: options().length, before: 0, after: 0 }
      : active.value
        ? viewWindow(offsets.value, view.value)
        : NO_ROWS,
  );
  // Once the list is drawn, and before the browser paints it. By the element, which a list
  // that is shown as it mounts has only then.
  watch(
    () => (active.value ? element() : undefined),
    (target, _, onCleanup) => {
      if (target) onCleanup(scroller.attach(target, rows));
    },
    { flush: "post", immediate: true },
  );
  watch(
    [active, offsets, drawn] as const,
    ([isActive, laidOut, window]) => {
      if (isActive) scroller.drawn(laidOut, window);
    },
    { flush: "post", immediate: true },
  );
  return {
    items: computed(() =>
      virtual() ? options().slice(drawn.value.start, drawn.value.end) : options(),
    ),
    start: computed(() => drawn.value.start),
    before: computed(() => drawn.value.before),
    after: computed(() => drawn.value.after),
    style: computed(() => (virtual() ? rowWindowStyle(drawn.value) : undefined)),
    count: computed(() => (virtual() ? options().length : undefined)),
  };
}
