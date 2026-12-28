import { chevronLeft, chevronRight } from "@acme/tokens/icons";
import {
  classes,
  type CarouselBaseProps,
  carouselOptions,
  carouselMachine,
  rootAttributes,
} from "@acme/ui-core";
import * as machine from "@zag-js/carousel";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import { useId, type ReactNode, useRef } from "react";
import { useDirection } from "./direction.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps } from "./root.ts";
export type { CarouselItem } from "@acme/ui-core";
export type CarouselProps = CarouselBaseProps<ReactNode> &
  RootProps & { onIndexChange?: (index: number) => void };
export function Carousel(props: CarouselProps) {
  const labels = useLabels();
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const dir = useDirection(rootRef);
  const service = useMachine(carouselMachine, {
    id,
    ...carouselOptions(props, labels),
    dir,
    onPageChange: (details: machine.PageChangeDetails) => props.onIndexChange?.(details.page),
  });
  const api = machine.connect(service, normalizeProps);
  return (
    <div
      {...mergeProps(api.getRootProps(), { style: props.style })}
      ref={rootRef}
      {...rootAttributes(props)}
      className={classes("acme-carousel", props.className)}
      role="region"
      aria-roledescription={undefined}
      aria-label={props.label}
    >
      <div {...api.getItemGroupProps()} className="acme-carousel__slides">
        {props.items.map((item, index) => (
          <div
            key={item.id}
            {...api.getItemProps({ index: index })}
            aria-roledescription={undefined}
            inert={!api.isInView(index)}
            className="acme-carousel__slide"
          >
            {item.content}
          </div>
        ))}
      </div>
      {props.showControls !== false && (
        <div className="acme-carousel__controls">
          <button type="button" {...api.getPreviousTriggerProps()} className="acme-carousel__step">
            <Icon icon={chevronLeft} size="sm" />
          </button>
          <button type="button" {...api.getNextTriggerProps()} className="acme-carousel__step">
            <Icon icon={chevronRight} size="sm" />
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
            />
          ))}
        </div>
      )}
    </div>
  );
}
