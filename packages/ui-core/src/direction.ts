export type WritingDirection = "ltr" | "rtl";

/** The direction of the page, before a component is on it to read its own. A server knows none. */
export function pageDirection(): WritingDirection {
  return globalThis.document?.documentElement.dir === "rtl" ? "rtl" : "ltr";
}

/**
 * The direction text runs in around `element`, which a part of the page can have of its own.
 * Read from its parent: Zag writes the direction it was given on the element itself.
 */
export function directionAround(element: Element): WritingDirection {
  return getComputedStyle(element.parentElement ?? element).direction === "rtl" ? "rtl" : "ltr";
}

const readers = new Set<() => void>();
let observer: MutationObserver | undefined;

/**
 * Calls `onDirection` with the direction around `element`, now and whenever a `dir` on the page
 * changes it. One observer serves every component that asks. Returns the function that stops it.
 */
export function watchDirection(
  element: Element | null | undefined,
  onDirection: (direction: WritingDirection) => void,
): () => void {
  if (!element) return () => {};
  let last: WritingDirection | undefined;
  const read = () => {
    const next = directionAround(element);
    if (next !== last) onDirection(next);
    last = next;
  };
  read();
  readers.add(read);
  observer ??= new MutationObserver(() => {
    for (const reader of readers) reader();
  });
  if (readers.size === 1) {
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["dir"],
      subtree: true,
    });
  }
  return () => {
    readers.delete(read);
    if (readers.size === 0) observer?.disconnect();
  };
}
