import type { LightboxItem } from "../../src/lightbox.ts";
import { DAY, NIGHT } from "../../src/preview/fixtures.ts";
import { builder, type Screen } from "../../src/preview/model.ts";

const ITEMS: readonly LightboxItem[] = [
  { id: "night", src: NIGHT, alt: "First photo", caption: "Taken at night" },
  { id: "day", src: DAY, alt: "Second photo", caption: "Taken by day" },
  { id: "none", alt: "Third photo" },
];

export function lightbox(): Screen {
  const { ui, el, screen } = builder<{ open: boolean; index: number }>();
  return screen({ open: false, index: 0 }, [
    ui.Button({ onPress: () => ({ open: true }) }, "Open the photos"),
    ui.Lightbox({
      id: "photos",
      class: "app-photos",
      open: (state) => state.open,
      items: ITEMS,
      index: (state) => state.index,
      onIndexChange: (_, index) => ({ index }),
      onOpenChange: (_, open) => ({ open }),
    }),
    el("div", { style: { height: "3000px" } }, "A long page"),
  ]);
}
