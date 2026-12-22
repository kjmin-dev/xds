export type LightboxItem = {
  id: string;
  src?: string;
  alt: string;
  caption?: string;
};

export type LightboxBaseProps = {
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
  dialog: "acme-lightbox__dialog",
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
