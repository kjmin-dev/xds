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
    progressRingPercent,
    progressRingState,
    rootAttributes,
  } from "@acme/ui-core";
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
  const percent = $derived(progressRingPercent(value));
  const state = $derived(progressRingState(percent));
</script>

<div
  {...rootAttributes(rest)}
  class={classes("acme-progress-ring", className)}
  {style}
  data-size={size}
  data-value={percent}
  data-max={100}
  data-state={state}
>
  <svg
    role="progressbar"
    aria-label={label}
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={percent}
    aria-valuetext={`${percent}%`}
    data-state={state}
    class={PARTS.circle}
  >
    <circle class={PARTS.track}></circle>
    <circle class={PARTS.range} style:--percent={percent}></circle>
  </svg>
  {#if showValue}
    <span aria-hidden="true" class={PARTS.value}>{percent}%</span>
  {/if}
</div>
