import type * as carousel from "@zag-js/carousel";
import { isControlled } from "./root.ts";
export type CarouselItem<Node> = { id: string; label: string; content: Node };
export type CarouselBaseProps<Node> = {
  label: string;
  items: readonly CarouselItem<Node>[];
  index?: number;
  defaultIndex?: number;
  loop?: boolean;
  showControls?: boolean;
  showIndicators?: boolean;
};
export function carouselIndex(index: number | undefined, count: number) {
  return Math.max(
    0,
    Math.min(count - 1, index !== undefined && Number.isFinite(index) ? Math.floor(index) : 0),
  );
}
export function carouselOptions(
  props: CarouselBaseProps<unknown>,
  labels: { previousSlide: string; nextSlide: string },
  supplied: object = props,
): Omit<carousel.Props, "id"> {
  const count = props.items.length;
  return {
    count,
    loop: props.loop ?? false,
    allowMouseDrag: true,
    dir: globalThis.document?.documentElement.dir === "rtl" ? "rtl" : "ltr",
    page: isControlled(supplied, "index") ? carouselIndex(props.index, count) : undefined,
    defaultPage: carouselIndex(props.defaultIndex, count),
    translations: {
      previousTrigger: labels.previousSlide,
      nextTrigger: labels.nextSlide,
      indicator: (i) => props.items[i]?.label ?? String(i + 1),
      item: (i) => props.items[i]?.label ?? String(i + 1),
    },
  };
}
export const instantCarouselScroll = () =>
  globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
