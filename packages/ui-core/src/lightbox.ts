export type LightboxItem = {
  id: string;
  src?: string;
  alt: string;
  caption?: string;
};

export type LightboxBaseProps = {
  /** Whether the viewer is shown. It never closes itself: this decides. */
  open: boolean;
  items: readonly LightboxItem[];
  index?: number;
  closeLabel?: string;
  previousLabel?: string;
  nextLabel?: string;
};

export const LIGHTBOX_PARTS = {
  root: "acme-lightbox",
  backdrop: "acme-lightbox__backdrop",
  positioner: "acme-lightbox__positioner",
  header: "acme-lightbox__header",
  counter: "acme-lightbox__counter",
  controls: "acme-lightbox__controls",
  zoom: "acme-lightbox__zoom",
  close: "acme-lightbox__close",
  stage: "acme-lightbox__stage",
  prev: "acme-lightbox__prev",
  next: "acme-lightbox__next",
  mediaWrap: "acme-lightbox__media-wrap",
  image: "acme-lightbox__image",
  placeholder: "acme-lightbox__placeholder",
  caption: "acme-lightbox__caption",
} as const;

export function clampLightboxIndex(index: number | undefined, length: number): number {
  if (length <= 0) return 0;
  const n = index ?? 0;
  return Math.max(0, Math.min(Math.trunc(n), length - 1));
}

/**
 * For the `keydown` of the viewer: the item the arrow key goes to, where Right is the next one,
 * or the previous from right to left. `undefined` for any other key, and past either end, where
 * the viewer stops.
 */
export function lightboxKeyIndex(
  event: {
    key: string;
    altKey: boolean;
    ctrlKey: boolean;
    metaKey: boolean;
    currentTarget: EventTarget | null;
  },
  index: number,
  length: number,
): number | undefined {
  if (event.altKey || event.ctrlKey || event.metaKey) return undefined;
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return undefined;
  const viewer = event.currentTarget;
  const rtl = viewer instanceof Element && getComputedStyle(viewer).direction === "rtl";
  const next = index + ((event.key === "ArrowRight") === rtl ? -1 : 1);
  return next >= 0 && next < length ? next : undefined;
}
