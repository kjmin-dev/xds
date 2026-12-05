import {
  classes,
  type CarouselBaseProps,
  carouselOptions,
  instantCarouselScroll,
} from "@acme/ui-core";
import * as machine from "@zag-js/carousel";
import { normalizeProps, useMachine } from "@zag-js/solid";
import { createMemo, createUniqueId, For, Show, type Element } from "solid-js";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes, withStyle } from "./root.ts";
export type { CarouselItem } from "@acme/ui-core";
export type CarouselProps = CarouselBaseProps<Element> &
  RootProps & { onIndexChange?: (index: number) => void };
export function Carousel(props: CarouselProps) {
  const labels = useLabels();
  const id = createUniqueId();
  const service = useMachine(machine.machine, () => ({
    id,
    ...carouselOptions(props, labels()),
    onPageChange: (details: machine.PageChangeDetails) => props.onIndexChange?.(details.page),
  }));
  const api = createMemo(() => machine.connect(service, normalizeProps));
  const root = withStyle(
    () => api().getRootProps(),
    () => props.style,
    rootAttributes(props),
  );
  return (
    <div
      {...root}
      class={classes("acme-carousel", props.class)}
      role="region"
      aria-label={props.label}
    >
      <div {...api().getItemGroupProps()} class="acme-carousel__slides">
        <For each={props.items}>
          {(item, index) => (
            <div {...api().getItemProps({ index: index() })} class="acme-carousel__slide">
              {item.content}
            </div>
          )}
        </For>
      </div>
      <Show when={props.showControls !== false}>
        <div class="acme-carousel__controls">
          <button
            type="button"
            {...api().getPreviousTriggerProps()}
            class="acme-carousel__step"
            onClick={() => api().scrollPrevious(instantCarouselScroll())}
          >
            <Icon name="chevron-left" size="sm" />
          </button>
          <button
            type="button"
            {...api().getNextTriggerProps()}
            class="acme-carousel__step"
            onClick={() => api().scrollNext(instantCarouselScroll())}
          >
            <Icon name="chevron-right" size="sm" />
          </button>
        </div>
      </Show>
      <Show when={props.showIndicators !== false}>
        <div {...api().getIndicatorGroupProps()} class="acme-carousel__indicators">
          <For each={props.items}>
            {(item, index) => (
              <button
                type="button"
                {...api().getIndicatorProps({ index: index() })}
                aria-label={item.label}
                aria-current={api().page === index() ? "true" : undefined}
                class="acme-carousel__indicator"
                onClick={() => api().scrollTo(index(), instantCarouselScroll())}
              />
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}
