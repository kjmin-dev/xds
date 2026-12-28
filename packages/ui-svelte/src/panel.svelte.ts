import { setPanelOpen } from "@acme/ui-core";
import { untrack } from "svelte";
import type { Attachment } from "svelte/attachments";

/**
 * The body of a disclosure, which stays on the page when it is closed so that the browser's find
 * in page can open it (`setPanelOpen`). Attach `toggle` and `find` to its element, and give it
 * `hidden`. `onFind` is called when the search finds something in a closed one, which should open
 * it then. When `findable` gives false the search leaves it alone. Call it while the component is
 * set up.
 */
export function createPanel(
  open: () => boolean,
  onFind: () => void,
  findable: () => boolean = () => true,
): { toggle: Attachment<HTMLElement>; find: Attachment<HTMLElement>; hidden: true | undefined } {
  let shown: boolean | undefined;
  return {
    // Again on each toggle; the next one takes over from this one.
    toggle: (panel) => {
      const isOpen = open();
      const animate = shown !== undefined && shown !== isOpen;
      const stop = setPanelOpen(panel, isOpen, animate, findable());
      shown = isOpen;
      return stop;
    },
    // The browser tells a panel hidden with `hidden="until-found"` that it is about to show it.
    find: (panel) => {
      const listener = () => onFind();
      panel.addEventListener("beforematch", listener);
      return () => panel.removeEventListener("beforematch", listener);
    },
    // A page rendered on the server shows the panel before the attachments can run, so a closed one
    // starts hidden. Read once so setPanelOpen owns `hidden` from then on.
    hidden: untrack(open) ? undefined : true,
  };
}
