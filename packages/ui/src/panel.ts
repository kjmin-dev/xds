import { setPanelOpen } from "@acme/ui-core";
import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * The body of a disclosure, which stays on the page when it is closed so that the browser's find
 * in page can open it (`setPanelOpen`). Put `panelRef` and `hidden` on its element. `onFind` is
 * called when the search finds something in a closed one, which should open it then. With
 * `findable` false the search leaves it alone.
 */
export function usePanel(
  open: boolean,
  onFind: () => void,
  findable = true,
): { panelRef: RefObject<HTMLDivElement | null>; hidden: true | undefined } {
  const panelRef = useRef<HTMLDivElement>(null);
  // What the panel was last set to. A change animates; the first setting, and the same one
  // again when StrictMode runs the effect twice, do not.
  const shownRef = useRef<boolean>(undefined);
  // A page rendered on the server shows the panel before the effect below can run, so a
  // closed one starts hidden. The value never changes, so React leaves the attribute to the
  // effect from then on.
  const [closedAtFirst] = useState(!open);
  // Before the browser paints, so a closed panel never shows for a frame.
  useIsomorphicLayoutEffect(() => {
    if (!panelRef.current) return;
    const animate = shownRef.current !== undefined && shownRef.current !== open;
    const stop = setPanelOpen(panelRef.current, open, animate, findable);
    shownRef.current = open;
    // The next toggle takes over from this one.
    return stop;
  }, [open, findable]);
  // The browser tells a panel hidden with `hidden="until-found"` that it is about to show it.
  useEffect(() => {
    const element = panelRef.current;
    if (!element) return;
    element.addEventListener("beforematch", onFind);
    return () => element.removeEventListener("beforematch", onFind);
  }, [onFind]);
  return { panelRef, hidden: closedAtFirst || undefined };
}
