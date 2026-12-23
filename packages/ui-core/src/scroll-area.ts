export type ScrollOrientation = "vertical" | "horizontal" | "both";

export type ScrollAreaBaseProps = {
  label: string;
  orientation?: ScrollOrientation;
  /** Fades the content at each edge that has more beyond it. */
  fadeEdges?: boolean;
  maxHeight?: number;
};

export const SCROLL_AREA_PARTS = {
  root: "acme-scroll-area",
  viewport: "acme-scroll-area__viewport",
  content: "acme-scroll-area__content",
} as const;

/** How far the content reaches past each edge of what shows it, in pixels. */
export type ScrollOverflow = { top: number; right: number; bottom: number; left: number };

export function scrollOverflow(
  view: Pick<
    HTMLElement,
    "scrollTop" | "scrollLeft" | "scrollWidth" | "scrollHeight" | "clientWidth" | "clientHeight"
  >,
  rtl: boolean,
): ScrollOverflow {
  const across = view.scrollWidth - view.clientWidth;
  // From right to left a page scrolls from 0 at its right end to a negative number at its left.
  const left = rtl ? across + view.scrollLeft : view.scrollLeft;
  // Less than a pixel is a rounding, and less than none a page that bounces at its end.
  const past = (distance: number) => (distance < 1 ? 0 : Math.round(distance));
  return {
    top: past(view.scrollTop),
    right: past(across - left),
    bottom: past(view.scrollHeight - view.clientHeight - view.scrollTop),
    left: past(left),
  };
}

const EDGES = {
  top: "--acme-scroll-area-top",
  right: "--acme-scroll-area-right",
  bottom: "--acme-scroll-area-bottom",
  left: "--acme-scroll-area-left",
} as const;

/**
 * Keeps on `viewport`, the element that scrolls, how far its content reaches past each edge, for
 * the stylesheet to fade it by, and returns what stops it. Not a scroll-driven animation, which
 * a browser may not have, and which would leave the fades of content that does not overflow to
 * a rule of its own.
 */
export function followScrollEdges(viewport: HTMLElement): () => void {
  const update = () => {
    const rtl = getComputedStyle(viewport).direction === "rtl";
    const overflow = scrollOverflow(viewport, rtl);
    for (const edge of ["top", "right", "bottom", "left"] as const) {
      const value = `${overflow[edge]}px`;
      if (viewport.style.getPropertyValue(EDGES[edge]) !== value)
        viewport.style.setProperty(EDGES[edge], value);
    }
  };
  const observer = new ResizeObserver(update);
  observer.observe(viewport);
  if (viewport.firstElementChild) observer.observe(viewport.firstElementChild);
  viewport.addEventListener("scroll", update, { passive: true });
  update();
  return () => {
    observer.disconnect();
    viewport.removeEventListener("scroll", update);
    for (const name of Object.values(EDGES)) viewport.style.removeProperty(name);
  };
}
