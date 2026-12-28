import { setPanelOpen } from "@acme/ui-core";
import { type Accessor, createEffect, untrack } from "solid-js";

/**
 * The body of a disclosure, which stays on the page when it is closed so that the browser's find
 * in page can open it (`setPanelOpen`). Put `ref` and `hidden` on its element. `onFind` is called
 * when the search finds something in a closed one, which should open it then. When `findable`
 * gives false the search leaves it alone.
 */
export function createPanel(
  open: Accessor<boolean>,
  onFind: () => void,
  findable: Accessor<boolean> = () => true,
): { ref: (element: HTMLDivElement) => void; hidden: true | undefined } {
  let panel!: HTMLDivElement;
  let shown: boolean | undefined;
  createEffect(
    () => [open(), findable()] as const,
    ([isOpen, isFindable]) => {
      const animate = shown !== undefined && shown !== isOpen;
      const stop = setPanelOpen(panel, isOpen, animate, isFindable);
      shown = isOpen;
      // The next toggle takes over from this one.
      return stop;
    },
  );
  return {
    ref: (element) => {
      panel = element;
      // The browser tells a panel hidden with `hidden="until-found"` that it is about to show it.
      // The listener goes with the element.
      element.addEventListener("beforematch", () => onFind());
    },
    // A page rendered on the server shows the panel before the effect above can run, so a closed
    // one starts hidden. Read once so the effect owns `hidden` from then on.
    hidden: untrack(open) ? undefined : true,
  };
}
