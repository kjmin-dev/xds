import { ariaHidden } from "@zag-js/aria-hidden";
import { preventBodyScroll } from "@zag-js/remove-scroll";
import { createEffect, createMemo } from "solid-js";

/**
 * Makes an open Menu or Select list modal while `open()` is true: the rest of the page is
 * hidden from assistive technology, so a screen reader's cursor stays in the popup, where the
 * focus is held too, and the page does not scroll. The popup's underlay keeps the pointer off
 * the page. Zag does all of this around a dialog, but not around a menu or a select.
 */
export function modalPopover(open: () => boolean, popup: () => HTMLElement | undefined): void {
  // A memo, so that the effect runs as the popup opens or closes: `open` usually reads the
  // machine's api, which changes with every step of the highlight, and the effect would let the
  // page scroll and hide it from assistive technology again each time.
  createEffect(createMemo(open), (isOpen) => {
    if (!isOpen) return;
    const unlock = preventBodyScroll(document);
    // A frame later, once the popup is shown.
    const reveal = ariaHidden(() => [popup() ?? null], { defer: true });
    return () => {
      reveal();
      unlock();
    };
  });
}
