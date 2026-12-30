/**
 * Where PageDown (`direction` 1) or PageUp (-1) moves the highlight of a Menu or a Select's
 * list, as a native list box moves it: about a page on, where a page is the height of `list`
 * (the element that scrolls), or to the last or the first row when the list does not scroll.
 * `rows` selects the rows the highlight can be on. Returns the `data-value` of the row, which
 * the machine highlights by.
 */
export function pageTarget(list: HTMLElement, rows: string, direction: 1 | -1): string | undefined {
  const all = [...list.querySelectorAll<HTMLElement>(rows)];
  const current = all.find((row) => row.hasAttribute("data-highlighted"));
  let target = direction === 1 ? all.at(-1) : all[0];
  if (current !== undefined && list.scrollHeight > list.clientHeight) {
    const top = (row: HTMLElement) => row.getBoundingClientRect().top;
    const limit = top(current) + direction * list.clientHeight;
    // The furthest row that starts no more than a page away.
    const within = all.filter((row) => (direction === 1 ? top(row) <= limit : top(row) >= limit));
    target = (direction === 1 ? within.at(-1) : within[0]) ?? target;
  }
  return target?.dataset.value;
}

/** What of a key's event tells where it was pressed, and whose handler has it. */
export type KeyOrigin = { target: EventTarget | null; currentTarget: EventTarget | null };

/**
 * Whether a key was pressed in this list itself. React and Solid hand an event of a submenu, which
 * is drawn elsewhere on the page, to the menu it is written in as well.
 */
export function isOwnKey({ target, currentTarget }: Partial<KeyOrigin>): boolean {
  // A copy that `xds eject` made earlier says less of the event than it has.
  if (!(target instanceof Node) || !(currentTarget instanceof Node)) return true;
  return currentTarget.contains(target);
}

/**
 * For the keydown handler of an open Menu or Select list, ahead of Zag's, which skips a key
 * that was already handled. Tab stays in the list, which holds the focus until a choice,
 * Escape or a press outside closes it: Zag would close it and let the focus move on. PageDown
 * and PageUp move the highlight by `pageTarget`, where Zag's move it by ten rows whatever the
 * list's height; `highlight` takes the `data-value` of the row. A list that draws only the rows in view has no row a page away
 * to find, and gives the function that names it in place of `rows`.
 */
export function keepListKeys(
  event: { key: string; preventDefault(): void } & Partial<KeyOrigin>,
  list: HTMLElement | null | undefined,
  rows: string | ((direction: 1 | -1) => string | undefined),
  highlight: (value: string) => void,
): void {
  if (!isOwnKey(event)) return;
  if (event.key === "Tab") event.preventDefault();
  if ((event.key === "PageDown" || event.key === "PageUp") && list) {
    event.preventDefault();
    const direction = event.key === "PageDown" ? 1 : -1;
    const value = typeof rows === "string" ? pageTarget(list, rows, direction) : rows(direction);
    if (value !== undefined) highlight(value);
  }
}
