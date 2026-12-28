import { setPanelOpen } from "@acme/ui-core";
import { onBeforeUnmount, onMounted, watch } from "vue";

/**
 * The body of a disclosure, which stays on the page when it is closed so that the browser's find
 * in page can open it (`setPanelOpen`). `panel` reads its element, which takes the `hidden` this
 * returns. `onFind` is called when the search finds something in a closed one, which should open it
 * then. When `findable` gives false the search leaves it alone.
 */
export function usePanel(
  panel: () => HTMLElement | null | undefined,
  open: () => boolean,
  onFind: () => void,
  findable: () => boolean = () => true,
): { hidden: true | undefined } {
  let element: HTMLElement | null | undefined;
  // Set before the browser paints, so a closed panel never shows for a frame. Only a change
  // animates.
  onMounted(() => {
    element = panel();
    if (!element) return;
    setPanelOpen(element, open(), false, findable());
    // The browser tells a panel hidden with `hidden="until-found"` that it is about to show it.
    element.addEventListener("beforematch", onFind);
  });
  onBeforeUnmount(() => element?.removeEventListener("beforematch", onFind));
  watch(
    [open, findable],
    ([isOpen, isFindable], [wasOpen], onCleanup) => {
      if (!element) return;
      // The next toggle takes over from this one.
      onCleanup(setPanelOpen(element, isOpen, isOpen !== wasOpen, isFindable));
    },
    { flush: "post" },
  );
  // A page rendered on the server shows the panel before onMounted can run, so a closed one starts
  // hidden. Read once so setPanelOpen owns `hidden` from then on.
  return { hidden: open() ? undefined : true };
}
