<!--
  @component
  A determinate circular progress indicator, from 0 to 1, for uploads, downloads and timers.
-->
<script module lang="ts">
  import type { ProgressRingBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { ProgressRingSize } from "@acme/ui-core";

  export type ProgressRingProps = ProgressRingBaseProps & RootProps;
</script>

<script lang="ts">
  import {
    classes,
    PROGRESS_RING_PARTS as PARTS,
    progressRingMachineProps,
    progressRingPercent,
    rootAttributes,
  } from "@acme/ui-core";
  import * as progress from "@zag-js/progress";
  import { mergeProps, normalizeProps, useMachine } from "@zag-js/svelte";
  import type { SVGAttributes } from "svelte/elements";
  import { useDefaults } from "./defaults.svelte.ts";

  let {
    value,
    label,
    size: givenSize,
    showValue = false,
    class: className,
    style,
    ...rest
  }: ProgressRingProps = $props();

  const defaults = useDefaults("ProgressRing");
  const size = $derived(givenSize ?? defaults().size ?? "md");
  const id = $props.id();
  const service = useMachine(progress.machine, () => ({
    id,
    ids: rest.id !== undefined ? { root: rest.id } : undefined,
    ...progressRingMachineProps(value),
  }));
  const api = $derived(progress.connect(service, normalizeProps));
  const circleProps = $derived.by(() => {
    const { "aria-labelledby": _labelledBy, ...circle } = api.getCircleProps();
    return circle as SVGAttributes<SVGSVGElement>;
  });
  const trackProps = $derived(api.getCircleTrackProps() as SVGAttributes<SVGCircleElement>);
  const rangeProps = $derived(api.getCircleRangeProps() as SVGAttributes<SVGCircleElement>);
  const percent = $derived(progressRingPercent(value));
</script>

<div
  {...mergeProps(api.getRootProps(), {
    ...rootAttributes(rest),
    class: classes("acme-progress-ring", className),
    style,
  })}
  data-size={size}
>
  <svg {...circleProps} aria-label={label} class={PARTS.circle}>
    <circle {...trackProps} class={PARTS.track}></circle>
    <circle {...rangeProps} class={PARTS.range}></circle>
  </svg>
  {#if showValue}
    <span aria-hidden="true" class={PARTS.value}>{percent}%</span>
  {/if}
</div>
