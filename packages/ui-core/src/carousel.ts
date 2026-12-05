import * as carousel from "@zag-js/carousel";
import { getReleaseSnapIndex } from "@zag-js/scroll-snap";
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
    loop: count > 1 && (props.loop ?? false),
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
const reducedMotion = () =>
  globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
const actions = carousel.machine.implementations?.actions;
const itemGroup = carousel.anatomy.build().itemGroup;

/** Zag also scrolls on external page changes, keyboard navigation and drag release.
 * Apply the motion preference at those scroll actions so all entry points agree.
 */
export const carouselMachine: carousel.Machine = {
  ...carousel.machine,
  implementations: {
    ...carousel.machine.implementations,
    actions: {
      ...actions,
      scrollToPage(params) {
        actions?.scrollToPage?.(
          reducedMotion() ? { ...params, event: { ...params.event, instant: true } } : params,
        );
      },
      endDragging(params) {
        if (!reducedMotion()) {
          actions?.endDragging?.(params);
          return;
        }
        const el = params.scope.query<HTMLElement>(params.scope.selector(itemGroup));
        const snaps = params.context.get("pageSnapPoints");
        if (!el || !snaps.length) return;
        const x = params.computed("isHorizontal");
        const target =
          snaps[
            getReleaseSnapIndex(snaps, x ? el.scrollLeft : el.scrollTop, params.event.velocity)
          ];
        if (target !== undefined)
          el.scrollTo(
            x ? { left: target, behavior: "instant" } : { top: target, behavior: "instant" },
          );
      },
    },
  },
};
