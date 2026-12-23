import type { LightboxItem } from "../../lightbox.ts";
import { DAY, NIGHT } from "../fixtures.ts";
import { el, ui } from "../kit.ts";

const ITEMS: readonly LightboxItem[] = [
  { id: "night", src: NIGHT, alt: "Mountains at night", caption: "The ridge, a little after ten" },
  { id: "day", src: DAY, alt: "Mountains by day", caption: "The same ridge the next morning" },
  { id: "missing", alt: "The valley, which has no picture yet" },
];

export const lightbox = () => [
  el(
    "div",
    { class: "flex" },
    ui.Button({ onPress: () => ({ lightboxOpen: true }) }, "Open the pictures"),
  ),
  ui.Lightbox({
    open: ({ lightboxOpen }) => lightboxOpen,
    items: ITEMS,
    index: ({ lightboxIndex }) => lightboxIndex,
    onIndexChange: (_, lightboxIndex) => ({ lightboxIndex }),
    onOpenChange: (_, lightboxOpen) => ({ lightboxOpen }),
  }),
];
