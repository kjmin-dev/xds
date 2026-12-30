/**
 * Focuses a control that a press or a click has reached, unless it has the focus already,
 * without the keyboard's focus ring. The browser marks focus that a script moves with the ring,
 * as it marks keyboard focus. A control that Zag focuses from a script after a press, or that
 * must have the focus before Zag acts on its click, takes the focus here first, without it.
 */
export function focusWithoutRing(element: HTMLElement | null | undefined): void {
  if (element && document.activeElement !== element) {
    element.focus({ preventScroll: true, focusVisible: false });
  }
}

/**
 * Focuses a control in place of one that has the focus and has just been disabled. In a popup, Zag
 * takes the focus for lost while it goes from the one to the other, and gives it to the popup
 * itself; asked again from there, the control gets it.
 */
export function focusFromDisabled(element: HTMLElement, options?: FocusOptions): void {
  element.focus(options);
  if (document.activeElement !== element) element.focus(options);
}

const FOCUSABLE_CONTROL =
  'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])';

let lastPointerControl: WeakRef<HTMLElement> | undefined;
let lastPointerAt = 0;
let watchingPointer = false;

/**
 * Watches document pointer presses once so controlled overlays (such as Dialog) know which
 * control was clicked in browsers like WebKit that do not focus a `<button>` on pointer click.
 */
export function trackPointerFocus(): void {
  if (watchingPointer || typeof document === "undefined") return;
  watchingPointer = true;
  document.addEventListener(
    "pointerdown",
    (event) => {
      const target = event.target;
      const control =
        target instanceof Element ? target.closest<HTMLElement>(FOCUSABLE_CONTROL) : null;
      lastPointerControl = control ? new WeakRef(control) : undefined;
      lastPointerAt = Date.now();
    },
    { capture: true, passive: true },
  );
}

/**
 * The element focus should return to when an overlay without a Zag trigger closes: the focused
 * control, or the control pressed moments before where the browser did not give it the focus. Safari
 * focuses no `<button>` on a click. It leaves the focus on `document.body`, or gives it to the
 * closest element around the button that takes it, such as the dialog the button is in.
 */
export function captureFocusOrigin(exclude?: Element | null): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const { activeElement: active, body, documentElement } = document;
  const focused =
    active instanceof HTMLElement &&
    active !== body &&
    active !== documentElement &&
    !exclude?.contains(active)
      ? active
      : null;
  if (Date.now() - lastPointerAt < 1000) {
    const control = lastPointerControl?.deref();
    if (
      control?.isConnected &&
      !exclude?.contains(control) &&
      (!focused || focused.contains(control))
    )
      return control;
  }
  return focused;
}

/**
 * Where the focus goes as an overlay opens: `surface` itself, so that a screen reader reads its
 * title first, unless a control inside took the focus as it was drawn. That is how an app starts a
 * dialog of one field in the field (TextField's `autoFocus`), and moving the focus out again would
 * undo it.
 */
export function focusOnOpen(surface: HTMLElement | null | undefined): HTMLElement | null {
  const active = typeof document === "undefined" ? null : document.activeElement;
  if (active instanceof HTMLElement && surface?.contains(active)) return active;
  return surface ?? null;
}

/**
 * Where the focus goes as an overlay closes: what `returnFocus` gives, or else `opener`, the
 * control that had it before. Neither may still be on the page: a dialog that deletes a row takes
 * the row's button with it.
 */
export function focusOnClose(
  opener: HTMLElement | null,
  returnFocus: (() => HTMLElement | null | undefined) | undefined,
): HTMLElement | null {
  const chosen = returnFocus?.();
  if (chosen?.isConnected) return chosen;
  return opener?.isConnected ? opener : null;
}

/**
 * Moves keyboard focus across enabled items matching `selector` within `container` on arrow,
 * Home, and End keys. Returns the newly focused element, or null when the key is not a roving
 * navigation key (or while IME composition / modifier keys are active).
 */
export function moveRovingFocus(
  container: HTMLElement | null | undefined,
  selector: string,
  current: HTMLElement,
  event: {
    key: string;
    altKey?: boolean;
    ctrlKey?: boolean;
    metaKey?: boolean;
    isComposing?: boolean;
    defaultPrevented?: boolean;
  },
  options?: { orientation?: "horizontal" | "vertical"; loop?: boolean },
): HTMLElement | null {
  if (!container || event.defaultPrevented || event.isComposing) return null;
  if (event.altKey || event.ctrlKey || event.metaKey) return null;
  const items = [...container.querySelectorAll<HTMLElement>(selector)].filter(
    (element) =>
      !(element as HTMLButtonElement).disabled && element.getAttribute("aria-disabled") !== "true",
  );
  const index = items.indexOf(current);
  if (index === -1 || items.length === 0) return null;
  const orientation = options?.orientation ?? "horizontal";
  const loop = options?.loop ?? true;
  const rtl = orientation === "horizontal" && getComputedStyle(container).direction === "rtl";
  const nextKey = orientation === "vertical" ? "ArrowDown" : rtl ? "ArrowLeft" : "ArrowRight";
  const prevKey = orientation === "vertical" ? "ArrowUp" : rtl ? "ArrowRight" : "ArrowLeft";
  let nextIndex = -1;
  if (event.key === nextKey) {
    nextIndex = index + 1 < items.length ? index + 1 : loop ? 0 : index;
  } else if (event.key === prevKey) {
    nextIndex = index - 1 >= 0 ? index - 1 : loop ? items.length - 1 : index;
  } else if (event.key === "Home") {
    nextIndex = 0;
  } else if (event.key === "End") {
    nextIndex = items.length - 1;
  } else {
    return null;
  }
  const target = items[nextIndex];
  if (!target) return null;
  target.focus();
  return target;
}

/**
 * Keeps a box that scrolls in reach of the keyboard. While its content does not fit and holds no
 * control the Tab key stops at, the box is a stop itself, with the name `named` has, and the arrow
 * keys scroll it from there. Chrome and Firefox do this for any such box, and Safari for none.
 * Returns what ends it.
 */
export function keepScrollInReach(box: HTMLElement, named: Element | null): () => void {
  let frame = 0;
  const update = () => {
    frame = 0;
    const overflows = box.scrollWidth > box.clientWidth || box.scrollHeight > box.clientHeight;
    const holdsStop = () =>
      [...box.querySelectorAll<HTMLElement>(FOCUSABLE_CONTROL)].some(
        (control) => control.tabIndex >= 0,
      );
    if (overflows && !holdsStop()) {
      box.tabIndex = 0;
      box.role = "group";
      box.ariaLabel = named?.getAttribute("aria-label") ?? null;
    } else if (document.activeElement !== box) {
      // The box that has the focus keeps it: it would be lost with the stop.
      for (const name of ["tabindex", "role", "aria-label"]) box.removeAttribute(name);
    }
  };
  // Once a frame, however much of a long table is drawn anew.
  const schedule = () => {
    if (frame === 0) frame = requestAnimationFrame(update);
  };
  const sizes = new ResizeObserver(schedule);
  sizes.observe(box);
  const content = new MutationObserver(schedule);
  content.observe(box, { childList: true, characterData: true, subtree: true });
  update();
  return () => {
    cancelAnimationFrame(frame);
    sizes.disconnect();
    content.disconnect();
  };
}

/**
 * For the control in a field that takes its choice away, which goes with the choice: gives the
 * focus to the field, which would be lost with the control.
 */
export function focusClearedField(control: HTMLElement): void {
  const field = control.parentElement;
  focusWithoutRing(field?.querySelector<HTMLElement>("input") ?? field?.querySelector("button"));
}
