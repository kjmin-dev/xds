<script module lang="ts">
  import type { CarouselBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";
  export type { CarouselItem } from "@acme/ui-core";
  export type CarouselProps = CarouselBaseProps<Snippet | string> &
    RootProps & { onIndexChange?: (index: number) => void };
</script>

<script lang="ts">
  import { chevronLeft, chevronRight } from "@acme/tokens/icons";
  import { classes, rootAttributes, carouselOptions, carouselMachine } from "@acme/ui-core";
  import * as machine from "@zag-js/carousel";
  import { mergeProps, normalizeProps, useMachine } from "@zag-js/svelte";
  import { createDirection } from "./direction.svelte.ts";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";
  let props: CarouselProps = $props();
  const id = $props.id();
  const labels = useLabels();
  const direction = createDirection();
  const service = useMachine(carouselMachine, () => ({
    id,
    ...carouselOptions(props, labels()),
    dir: direction.current,
    onPageChange: (details: machine.PageChangeDetails) => props.onIndexChange?.(details.page),
  }));
  const api = $derived(machine.connect(service, normalizeProps));
</script>

<div
  {@attach direction.track}
  {...mergeProps(api.getRootProps(), { style: props.style })}
  {...rootAttributes(props)}
  class={classes("acme-carousel", props.class)}
  role="region"
  aria-roledescription={undefined}
  aria-label={props.label}
>
  <div {...api.getItemGroupProps()} class="acme-carousel__slides">
    {#each props.items as item, index (item.id)}<div
        {...api.getItemProps({ index })}
        aria-roledescription={undefined}
        inert={!api.isInView(index)}
        class="acme-carousel__slide"
      >
        {#if typeof item.content === "function"}{@render item.content()}{:else}{item.content}{/if}
      </div>{/each}
  </div>
  {#if props.showControls !== false}<div class="acme-carousel__controls">
      <button type="button" {...api.getPreviousTriggerProps()} class="acme-carousel__step"
        ><Icon icon={chevronLeft} size="sm" /></button
      ><button type="button" {...api.getNextTriggerProps()} class="acme-carousel__step"
        ><Icon icon={chevronRight} size="sm" /></button
      >
    </div>{/if}
  {#if props.showIndicators !== false}<div
      {...api.getIndicatorGroupProps()}
      class="acme-carousel__indicators"
    >
      {#each props.items as item, index (item.id)}<button
          type="button"
          {...api.getIndicatorProps({ index })}
          aria-label={item.label}
          aria-current={api.page === index ? "true" : undefined}
          class="acme-carousel__indicator"
        ></button>{/each}
    </div>{/if}
</div>
