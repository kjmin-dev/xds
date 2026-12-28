import { afterAnimations } from "./animation.ts";

/**
 * Opens or closes the body of a disclosure: an Accordion's item, a Collapsible. A closed one stays
 * on the page with `hidden="until-found"`, so the browser's find in page still opens it, and is
 * hidden only once the transition its stylesheet gives it, if any, has finished: nothing is
 * measured here. With `findable` false it is hidden from the search too, for a body that cannot be
 * opened.
 *
 * Call it on every change of `open`, with `animate` false the first time, when there is nothing to
 * move from. Returns the function that stops the change from settling: call it before the next
 * change, which takes over.
 */
export function setPanelOpen(
  panel: HTMLElement,
  open: boolean,
  animate: boolean,
  findable = true,
): () => void {
  if (open) {
    panel.removeAttribute("hidden");
    return () => {};
  }
  const hide = () => panel.setAttribute("hidden", findable ? "until-found" : "");
  if (animate) return afterAnimations([panel], hide);
  hide();
  return () => {};
}
