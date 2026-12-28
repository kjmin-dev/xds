/** An element of the page, or what finds it as an overlay opens. */
export type OverlayContainerTarget =
  | HTMLElement
  | null
  | undefined
  | (() => HTMLElement | null | undefined);

/** Gives the element that an overlay is drawn at the end of, asked as the overlay opens. */
export type OverlayContainerFinder = () => HTMLElement;

/**
 * Where overlays are drawn without an OverlayContainer: at the end of the body, above everything.
 * What the browser itself puts on top is above that too, and hides it: an element in fullscreen,
 * or a native dialog opened with `showModal()`.
 */
export const pageBody: OverlayContainerFinder = () => document.body;

/** Where an OverlayContainer has overlays drawn: in `target`, or where `outer` says while the
 * app gives none or its element is not on the page yet. */
export function overlayContainerFinder(
  target: OverlayContainerTarget,
  outer: OverlayContainerFinder,
): OverlayContainerFinder {
  return () => (typeof target === "function" ? target() : target) ?? outer();
}
