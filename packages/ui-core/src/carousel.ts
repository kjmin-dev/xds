import * as carousel from "@zag-js/carousel";
import { getReleaseSnapIndex } from "@zag-js/scroll-snap";
import { isControlled } from "./root.ts";
import { prefersReducedMotion } from "./theme-scope.ts";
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
const reducedMotion = () => prefersReducedMotion();
const actions = carousel.machine.implementations?.actions;
const { itemGroup, item } = carousel.anatomy.build();

/** Zag also scrolls on external page changes, keyboard navigation and drag release.
 * Apply the motion preference at those scroll actions so all entry points agree.
 */
export const carouselMachine: carousel.Machine = {
  ...carousel.machine,
  implementations: {
    ...carousel.machine.implementations,
    effects: {
      ...carousel.machine.implementations?.effects,
      // Zag watches the slides that are there as the carousel mounts, by their index. A slide
      // added later would never count as in view and would stay hidden from assistive
      // technology, and a slide that took the index of a removed one would keep its state.
      // So this watches the slides as they come and go, and by element.
      trackSlideIntersections({ scope, prop, context }) {
        const group = scope.query<HTMLElement>(scope.selector(itemGroup));
        if (!group) return;
        const slides = () => [...group.querySelectorAll<HTMLElement>(`:scope > [${item.attr}]`)];
        const shown = new Set<Element>();
        const report = () => {
          const next = slides().flatMap((slide) => {
            const index = Number(slide.dataset.index ?? "-1");
            return shown.has(slide) && index >= 0 ? [index] : [];
          });
          const last = context.get("slidesInView");
          if (next.length !== last.length || next.some((index, at) => index !== last[at]))
            context.set("slidesInView", next);
        };
        const Intersections = scope.getWin().IntersectionObserver;
        const intersections = new Intersections(
          (entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting) shown.add(entry.target);
              else shown.delete(entry.target);
            }
            report();
          },
          { root: group, threshold: prop("inViewThreshold") },
        );
        const watch = () => {
          const present = slides();
          // Watching a slide that is already watched changes nothing.
          for (const slide of present) intersections.observe(slide);
          for (const slide of shown) {
            if (present.includes(slide as HTMLElement)) continue;
            intersections.unobserve(slide);
            shown.delete(slide);
          }
          report();
        };
        const Mutations = scope.getWin().MutationObserver;
        const mutations = new Mutations(watch);
        mutations.observe(group, { childList: true });
        watch();
        return () => {
          mutations.disconnect();
          intersections.disconnect();
        };
      },
    },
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
