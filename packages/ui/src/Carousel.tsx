import {
  classes,
  type CarouselBaseProps,
  carouselOptions,
  instantCarouselScroll,
  rootAttributes,
} from "@acme/ui-core";
import * as machine from "@zag-js/carousel";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import { useId, type ReactNode } from "react";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps } from "./root.ts";
export type { CarouselItem } from "@acme/ui-core";
export type CarouselProps = CarouselBaseProps<ReactNode> &
  RootProps & { onIndexChange?: (index: number) => void };
export function Carousel(props: CarouselProps) {
  const labels = useLabels();
  const id = useId();
  const service = useMachine(machine.machine, {
    id,
    ...carouselOptions(props, labels),
    onPageChange: (details: machine.PageChangeDetails) => props.onIndexChange?.(details.page),
  });
  const api = machine.connect(service, normalizeProps);
  return (
    <div
      {...mergeProps(api.getRootProps(), { style: props.style })}
      {...rootAttributes(props)}
      className={classes("acme-carousel", props.className)}
      role="region"
      aria-label={props.label}
    >
      <div {...api.getItemGroupProps()} className="acme-carousel__slides">
        {props.items.map((item, index) => (
          <div
            key={item.id}
            {...api.getItemProps({ index: index })}
            className="acme-carousel__slide"
          >
            {item.content}
          </div>
        ))}
      </div>
      {props.showControls !== false && (
        <div className="acme-carousel__controls">
          <button
            type="button"
            {...api.getPreviousTriggerProps()}
            className="acme-carousel__step"
            onClick={() => api.scrollPrevious(instantCarouselScroll())}
          >
            <Icon name="chevron-left" size="sm" />
          </button>
          <button
            type="button"
            {...api.getNextTriggerProps()}
            className="acme-carousel__step"
            onClick={() => api.scrollNext(instantCarouselScroll())}
          >
            <Icon name="chevron-right" size="sm" />
          </button>
        </div>
      )}
      {props.showIndicators !== false && (
        <div {...api.getIndicatorGroupProps()} className="acme-carousel__indicators">
          {props.items.map((item, index) => (
            <button
              type="button"
              key={item.id}
              {...api.getIndicatorProps({ index: index })}
              aria-label={item.label}
              aria-current={api.page === index ? "true" : undefined}
              className="acme-carousel__indicator"
              onClick={() => api.scrollTo(index, instantCarouselScroll())}
            />
          ))}
        </div>
      )}
    </div>
  );
}
