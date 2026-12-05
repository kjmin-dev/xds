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
 * control, or—when a browser like WebKit left focus on `document.body` after a pointer click—the
 * control pressed moments before.
 */
export function captureFocusOrigin(exclude?: Element | null): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const active = document.activeElement;
  if (
    active instanceof HTMLElement &&
    active !== document.body &&
    active !== document.documentElement &&
    !exclude?.contains(active)
  ) {
    return active;
  }
  if (Date.now() - lastPointerAt < 1000) {
    const control = lastPointerControl?.deref();
    if (control?.isConnected && !exclude?.contains(control)) return control;
  }
  return null;
}
