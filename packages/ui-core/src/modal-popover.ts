import { inertOutside } from "@zag-js/dom-query/inert";
import { lockScroll } from "@zag-js/dom-query/scroll-lock";

/**
 * Makes an open Menu's, Select's or calendar's popup modal: the rest of the page is out of reach
 * of assistive technology, so a screen reader's cursor stays in the popup, where the focus is
 * held too, and the page does not scroll. Returns what ends it.
 *
 * Zag does all of this around a dialog. Around these its `modal` stops the pointer and the
 * scrolling, and leaves the page to a screen reader.
 *
 * `popup` gives the element that places the popup. The underlay before it, which takes the presses
 * outside, stays in reach too: a press would go through one that is inert and take the focus out
 * of the popup.
 */
export function holdPage(popup: () => HTMLElement | null | undefined): () => void {
  const unlock = lockScroll(document);
  // A frame later, once the popup is shown.
  const release = inertOutside(() => {
    const element = popup();
    const before = element?.previousElementSibling;
    return [element ?? null, before instanceof HTMLElement ? before : null];
  });
  return () => {
    release();
    unlock();
  };
}
