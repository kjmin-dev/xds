import { afterAnimations } from "./animation.ts";
import { focusFromDisabled } from "./focus.ts";
import { prefersReducedMotion, readCssMs } from "./theme-scope.ts";

export type SortableListItem = {
  id: string;
  label: string;
  description?: string;
  disabled?: boolean;
};

export type SortableListBaseProps = {
  label: string;
  items: readonly SortableListItem[];
  disabled?: boolean;
  moveUpLabel?: string;
  moveDownLabel?: string;
};

export const SORTABLE_LIST_PARTS = {
  root: "acme-sortable-list",
  item: "acme-sortable-list__item",
  handle: "acme-sortable-list__handle",
  text: "acme-sortable-list__text",
  label: "acme-sortable-list__label",
  description: "acme-sortable-list__description",
  actions: "acme-sortable-list__actions",
  moveButton: "acme-sortable-list__move-button",
  moveUp: "acme-sortable-list__move-button--up",
  moveDown: "acme-sortable-list__move-button--down",
} as const;

/** The next place up or down that is not a disabled row's, or `undefined` where there is none. */
export function nextSortablePlace(
  items: readonly SortableListItem[],
  from: number,
  delta: -1 | 1,
): number | undefined {
  let to = from + delta;
  while (items[to]?.disabled) to += delta;
  return items[to] ? to : undefined;
}

/**
 * The list's ids once the row at `from` has moved to the place `to`. A disabled row keeps its
 * place: the others take their new order in the places that are left.
 */
export function reorderSortableIds(
  items: readonly SortableListItem[],
  from: number,
  to: number,
): string[] {
  const ids = items.map((item) => item.id);
  const moved = items[from];
  if (from === to || !moved || !items[to] || moved.disabled || items[to].disabled) return ids;
  const free = items.flatMap((item, index) => (item.disabled ? [] : [index]));
  const rows = free.filter((index) => index !== from).map((index) => ids[index] ?? "");
  rows.splice(free.indexOf(to), 0, moved.id);
  free.forEach((place, at) => {
    ids[place] = rows[at] ?? "";
  });
  return ids;
}

/** Where a row lies in the list before a drag moves it. */
export type SortableRow = { top: number; height: number; fixed?: boolean };

/**
 * The place a row dragged `by` pixels takes among the others. It passes a row once the edge it
 * moves towards that row with is past the row's middle, so rows of different heights change
 * places without going back and forth. The place of a fixed row is not to be had.
 */
export function sortableDropIndex(rows: readonly SortableRow[], from: number, by: number): number {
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

/** How near an edge of what scrolls the pointer has to be for a drag to scroll it. */
const EDGE = 48;
/** The most it scrolls in a frame, with the pointer at the edge. */
const FASTEST = 14;

/** How far to scroll in this frame for a pointer at `y` between `top` and `bottom`. */
export function sortableEdgeScroll(y: number, top: number, bottom: number): number {
  // Two edges closer together than that leave a middle where nothing scrolls.
  const edge = Math.min(EDGE, (bottom - top) / 3);
  if (edge <= 0) return 0;
  const share = (past: number) => FASTEST * Math.min(1, past / edge);
  if (y < top + edge) return -share(top + edge - y);
  if (y > bottom - edge) return share(y - bottom + edge);
  return 0;
}

type Reorder = ((ids: string[]) => void) | undefined;

const rowsOf = (list: Element) => [...list.children] as HTMLElement[];
const rowOf = (list: Element, id: string) => rowsOf(list).find((row) => row.dataset.value === id);

/** The watch on each list for a row that its owner has yet to move. */
const waiting = new WeakMap<Element, MutationObserver>();

/**
 * For a press on a row's move button: reports the new order, and once the list is drawn in it
 * puts the focus back on the row, which a framework may take out of the page to move it. At an
 * end the button pressed is disabled, and the row's other one takes the focus.
 */
export function moveSortableRow(
  button: HTMLElement,
  items: readonly SortableListItem[],
  from: number,
  delta: -1 | 1,
  onReorder: Reorder,
): void {
  const to = nextSortablePlace(items, from, delta);
  const list = button.closest("ul");
  const id = items[from]?.id;
  if (to === undefined || !list || id === undefined) return;
  waiting.get(list)?.disconnect();
  if (button === document.activeElement) {
    const { moveUp, moveDown } = SORTABLE_LIST_PARTS;
    const [same, other] = delta < 0 ? [moveUp, moveDown] : [moveDown, moveUp];
    const observer = new MutationObserver(() => {
      const row = rowOf(list, id);
      const active = document.activeElement;
      // The person has gone on to something else before the owner moved the row. The page, or a
      // dialog around the list, has only the focus that a row taken out to be moved lost.
      const left = active !== null && !active.contains(list) && !row?.contains(active);
      if (!row || left) observer.disconnect();
      if (!row || left || rowsOf(list).indexOf(row) === from) return;
      observer.disconnect();
      const control =
        row.querySelector<HTMLElement>(`.${same}:not(:disabled)`) ??
        row.querySelector<HTMLElement>(`.${other}:not(:disabled)`);
      if (control) focusFromDisabled(control);
    });
    waiting.set(list, observer);
    observer.observe(list, { childList: true, subtree: true, attributeFilter: ["disabled"] });
  }
  onReorder?.(reorderSortableIds(items, from, to));
}

/** What scrolls the list: the closest box around it that does, or the page. */
function scrollerOf(list: Element): Element {
  for (let parent = list.parentElement; parent; parent = parent.parentElement) {
    if (parent === document.body) break;
    if (
      parent.scrollHeight > parent.clientHeight &&
      /auto|scroll/.test(getComputedStyle(parent).overflowY)
    )
      return parent;
  }
  return document.scrollingElement ?? document.documentElement;
}

/**
 * For the `pointerdown` of a row's handle: drags the row among the others, which make room for
 * it, until the pointer is let go, and then reports the new order, once. Escape, or a gesture the
 * browser takes over, puts everything back and reports nothing.
 *
 * It moves the rows on the page and draws nothing: the list is drawn again only when its owner
 * takes the new order.
 */
export function dragSortableRow(
  event: {
    button: number;
    isPrimary: boolean;
    pointerId: number;
    clientY: number;
    currentTarget: EventTarget | null;
  },
  items: readonly SortableListItem[],
  onReorder: Reorder,
): void {
  const handle = event.currentTarget;
  if (event.button !== 0 || !event.isPrimary || !(handle instanceof HTMLElement)) return;
  const row = handle.closest("li");
  const list = row?.parentElement;
  if (!row || !list || list.hasAttribute("data-sorting")) return;
  const elements = rowsOf(list);
  const from = elements.indexOf(row);
  const origin = list.getBoundingClientRect().top;
  const rows = elements.map((element, index): SortableRow => {
    const box = element.getBoundingClientRect();
    return { top: box.top - origin, height: box.height, fixed: items[index]?.disabled ?? false };
  });
  const [first, second] = rows;
  const held = rows[from];
  const last = rows.at(-1);
  if (!first || !held || !last) return;
  const gap = second ? second.top - first.top - first.height : 0;
  const grabbed = event.clientY - origin;
  const scroller = scrollerOf(list);
  let y = event.clientY;
  let to = from;
  let frame = 0;

  const place = () => {
    const by = Math.max(
      first.top - held.top,
      Math.min(
        last.top + last.height - held.top - held.height,
        y - list.getBoundingClientRect().top - grabbed,
      ),
    );
    to = sortableDropIndex(rows, from, by);
    let top = first.top;
    for (const id of reorderSortableIds(items, from, to)) {
      const index = items.findIndex((item) => item.id === id);
      const [element, own] = [elements[index], rows[index]];
      if (!element || !own) continue;
      element.style.translate = index === from ? `0 ${by}px` : `0 ${top - own.top}px`;
      top += own.height + gap;
    }
  };
  const scroll = () => {
    // Its owner took the row away: the browser tells the page of the pointer it lost, and not the
    // handle, which is no longer on it.
    if (!row.isConnected) {
      end(false);
      return;
    }
    const page = scroller === document.scrollingElement;
    const box = scroller.getBoundingClientRect();
    const by = sortableEdgeScroll(
      y,
      page ? 0 : Math.max(0, box.top),
      page ? innerHeight : Math.min(innerHeight, box.bottom),
    );
    const before = scroller.scrollTop;
    // At once, whatever `scroll-behavior` the page asks for: each frame is a step of its own.
    if (by !== 0) scroller.scrollBy({ top: by, behavior: "instant" });
    if (scroller.scrollTop !== before) place();
    frame = requestAnimationFrame(scroll);
  };

  const drag = new AbortController();
  const { signal } = drag;
  const end = (drop: boolean) => {
    if (signal.aborted) return;
    drag.abort();
    cancelAnimationFrame(frame);
    if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
    const { id } = items[from] ?? {};
    // An owner that changed the list during the drag has made the order out of date.
    const current = rowsOf(list);
    const same = elements.every((element, index) => element === current[index]);
    const moved = drop && same && current.length === elements.length && to !== from;
    const dropped = row.getBoundingClientRect().top;
    row.removeAttribute("data-dragging");
    // Put back, the rows glide to their places. In a new order they are in them already, and
    // must not be seen to move as the owner draws the list again.
    if (moved) list.removeAttribute("data-sorting");
    for (const element of elements) element.style.translate = "";
    if (!moved || id === undefined) {
      afterAnimations(elements, () => list.removeAttribute("data-sorting"));
      return;
    }
    onReorder?.(reorderSortableIds(items, from, to));
    // Drawn in its new place, the row glides there from where it was let go.
    requestAnimationFrame(() => {
      const settled = rowOf(list, id);
      if (!settled || prefersReducedMotion(list)) return;
      const by = dropped - settled.getBoundingClientRect().top;
      const duration = readCssMs(list, "--acme-motion-duration-fast", 0);
      settled.animate([{ translate: `0 ${by}px` }, { translate: "0 0" }], {
        duration,
        easing: "ease-out",
      });
    });
  };

  handle.setPointerCapture(event.pointerId);
  row.toggleAttribute("data-dragging", true);
  list.toggleAttribute("data-sorting", true);
  const move = (next: PointerEvent) => {
    if (next.pointerId !== event.pointerId) return;
    y = next.clientY;
    place();
  };
  handle.addEventListener("pointermove", move, { signal });
  handle.addEventListener("pointerup", () => end(true), { signal });
  handle.addEventListener("pointercancel", () => end(false), { signal });
  // Also when the browser takes the pointer from the handle.
  handle.addEventListener("lostpointercapture", () => end(false), { signal });
  // On the window, and before the document's own listeners: an overlay around the list closes on
  // Escape, which here only ends the drag.
  window.addEventListener(
    "keydown",
    (pressed) => {
      if (pressed.key !== "Escape") return;
      pressed.preventDefault();
      pressed.stopPropagation();
      end(false);
    },
    { capture: true, signal },
  );
  frame = requestAnimationFrame(scroll);
}
