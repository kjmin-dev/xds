import { holdPage } from "@acme/ui-core";
import { createEffect, createMemo } from "solid-js";

/**
 * Makes an open Menu or Select list modal while `open()` is true (`holdPage` in ui-core). The
 * popup's underlay keeps the pointer off the page.
 */
export function modalPopover(open: () => boolean, popup: () => HTMLElement | undefined): void {
  // A memo, so that the effect runs as the popup opens or closes: `open` usually reads the
  // machine's api, which changes with every step of the highlight, and the effect would let the
  // page scroll and hide it from assistive technology again each time.
  createEffect(createMemo(open), (isOpen) => (isOpen ? holdPage(popup) : undefined));
}
