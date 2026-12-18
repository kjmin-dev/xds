import {
  classes,
  METER_PARTS,
  type MeterBaseProps,
  meterPercent,
  resolveMeterTone,
  rootPart,
} from "@acme/ui-core";
import { createUniqueId, Show } from "solid-js";
import { type RootProps, rootAttributes } from "./root.ts";

export type { MeterTone } from "@acme/ui-core";

export type MeterProps = MeterBaseProps & RootProps;

const ROOT = rootPart("Meter");

/** Displays a scalar measurement within a known range with optional threshold coloring. */
export function Meter(props: MeterProps) {
  const labelId = createUniqueId();
  const min = () => props.min ?? 0;
  const max = () => props.max ?? 100;
  const clamped = () => Math.min(max(), Math.max(min(), props.value));
  const percent = () => meterPercent(props.value, min(), max());
  const resolved = () =>
    resolveMeterTone({
      value: props.value,
      min: min(),
      max: max(),
      low: props.low,
      high: props.high,
      optimum: props.optimum,
      tone: props.tone,
    });

  return (
    <div
      {...rootAttributes(props)}
      class={classes(ROOT, METER_PARTS.root, props.class)}
      style={props.style}
    >
      <div class={METER_PARTS.header}>
        <span id={labelId} class={METER_PARTS.label}>
          {props.label}
        </span>
        <Show when={props.valueLabel}>
          <span class={METER_PARTS.value}>{props.valueLabel}</span>
        </Show>
      </div>
      <div
        role="meter"
        aria-labelledby={labelId}
        aria-valuenow={clamped()}
        aria-valuemin={min()}
        aria-valuemax={max()}
        aria-valuetext={props.valueLabel}
        class={METER_PARTS.track}
      >
        <div
          class={`${METER_PARTS.fill} ${METER_PARTS.fill}--${resolved()}`}
          style={{ width: `${percent()}%` }}
        />
      </div>
    </div>
  );
}
