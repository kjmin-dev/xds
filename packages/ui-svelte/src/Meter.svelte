<script module lang="ts">
  import type { MeterBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { MeterTone } from "@acme/ui-core";

  export type MeterProps = MeterBaseProps & RootProps;
</script>

<script lang="ts">
  import {
    classes,
    METER_PARTS,
    meterPercent,
    resolveMeterTone,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";

  let {
    value,
    label,
    min = 0,
    max = 100,
    low,
    high,
    optimum,
    valueLabel,
    tone = "auto",
    class: className,
    style,
    ...rest
  }: MeterProps = $props();

  const labelId = $props.id();
  const clamped = $derived(Math.min(max, Math.max(min, value)));
  const percent = $derived(meterPercent(value, min, max));
  const resolved = $derived(resolveMeterTone({ value, min, max, low, high, optimum, tone }));
</script>

<div
  {...rootAttributes(rest)}
  class={classes(rootPart("Meter"), METER_PARTS.root, className)}
  {style}
>
  <div class={METER_PARTS.header}>
    <span id={labelId} class={METER_PARTS.label}>{label}</span>
    {#if valueLabel}
      <span class={METER_PARTS.value}>{valueLabel}</span>
    {/if}
  </div>
  <div
    role="meter"
    aria-labelledby={labelId}
    aria-valuenow={clamped}
    aria-valuemin={min}
    aria-valuemax={max}
    aria-valuetext={valueLabel}
    class={METER_PARTS.track}
  >
    <div
      class={`${METER_PARTS.fill} ${METER_PARTS.fill}--${resolved}`}
      style:width={`${percent}%`}
    ></div>
  </div>
</div>
