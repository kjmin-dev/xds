import { holdPage } from "@acme/ui-core";

/**
 * Makes an open Menu or Select list modal while `open()` is true (`holdPage` in ui-core). The
 * popup's underlay keeps the pointer off the page. Call it while the component is set up.
 */
export function modalPopover(open: () => boolean, popup: () => HTMLElement | undefined): void {
  // Derived, so that the effect runs as the popup opens or closes: `open` usually reads the
  // machine's api, which changes with every step of the highlight, and the effect would let the
  // page scroll and hide it from assistive technology again each time.
  const isOpen = $derived(open());
  $effect(() => (isOpen ? holdPage(popup) : undefined));
}
