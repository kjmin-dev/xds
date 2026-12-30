import { holdPage } from "@acme/ui-core";
import { useLayoutEffect } from "react";

/**
 * Makes an open Menu or Select list modal while `open` is true (`holdPage` in ui-core). The
 * popup's underlay keeps the pointer off the page.
 */
export function useModalPopover(open: boolean, popup: () => HTMLElement | null): void {
  // As it closes, before the next frame, in which Zag gives the focus back to the trigger: the
  // page takes no focus while it is held.
  useLayoutEffect(() => {
    if (!open) return;
    return holdPage(popup);
    // `popup` reads a ref, which holds the same element for as long as the list is mounted.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [open]);
}
