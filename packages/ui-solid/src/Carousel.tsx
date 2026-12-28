import { chevronLeft, chevronRight } from "@acme/tokens/icons";
import { classes, type CarouselBaseProps, carouselOptions, carouselMachine } from "@acme/ui-core";
import * as machine from "@zag-js/carousel";
import { normalizeProps, useMachine } from "@zag-js/solid";
import { createMemo, createUniqueId, For, Show, type Element } from "solid-js";
import { createDirection } from "./direction.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
import { withStyle } from "./zag-style.ts";
export type { CarouselItem } from "@acme/ui-core";
export type CarouselProps = CarouselBaseProps<Element> &
  RootProps & { onIndexChange?: (index: number) => void };
export function Carousel(props: CarouselProps) {
  const labels = useLabels();
  const id = createUniqueId();
  const { direction, directionRef } = createDirection();
  const service = useMachine(carouselMachine, () => ({
    id,
    ...carouselOptions(props, labels()),
    dir: direction(),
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
      ref={directionRef}
      class={classes("acme-carousel", props.class)}
      role="region"
      aria-roledescription={undefined}
      aria-label={props.label}
    >
      <div {...api().getItemGroupProps()} class="acme-carousel__slides">
        <For each={props.items}>
          {(item, index) => (
            <div
              {...api().getItemProps({ index: index() })}
              aria-roledescription={undefined}
              inert={!api().isInView(index())}
              class="acme-carousel__slide"
            >
              {item.content}
            </div>
          )}
        </For>
      </div>
      <Show when={props.showControls !== false}>
        <div class="acme-carousel__controls">
          <button type="button" {...api().getPreviousTriggerProps()} class="acme-carousel__step">
            <Icon icon={chevronLeft} size="sm" />
          </button>
          <button type="button" {...api().getNextTriggerProps()} class="acme-carousel__step">
            <Icon icon={chevronRight} size="sm" />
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
              />
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}
