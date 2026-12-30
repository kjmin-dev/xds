import { holdPage } from "@acme/ui-core";
import { watch } from "vue";

/**
 * Makes an open Menu or Select list modal while `open()` is true (`holdPage` in ui-core). The
 * popup's underlay keeps the pointer off the page.
 */
export function useModalPopover(open: () => boolean, popup: () => HTMLElement | null): void {
  watch(
    open,
    (isOpen, _, onCleanup) => {
      if (isOpen) onCleanup(holdPage(popup));
    },
    { immediate: true },
  );
}
