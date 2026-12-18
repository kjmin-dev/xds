import {
  classes,
  METER_PARTS,
  type MeterBaseProps,
  meterPercent,
  resolveMeterTone,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { useId } from "react";
import type { RootProps } from "./root.ts";

export type { MeterTone } from "@acme/ui-core";

export type MeterProps = MeterBaseProps & RootProps;

/** Displays a scalar measurement within a known range with optional threshold coloring. */
export function Meter(props: MeterProps) {
  const {
    value,
    label,
    min = 0,
    max = 100,
    low,
    high,
    optimum,
    valueLabel,
    tone = "auto",
    className,
    style,
  } = props;
  const labelId = useId();
  const clamped = Math.min(max, Math.max(min, value));
  const percent = meterPercent(value, min, max);
  const resolved = resolveMeterTone({ value, min, max, low, high, optimum, tone });

  return (
    <div
      {...rootAttributes(props)}
      className={classes(rootPart("Meter"), METER_PARTS.root, className)}
      style={style}
    >
      <div className={METER_PARTS.header}>
        <span id={labelId} className={METER_PARTS.label}>
          {label}
        </span>
        {valueLabel && <span className={METER_PARTS.value}>{valueLabel}</span>}
      </div>
      <div
        role="meter"
        aria-labelledby={labelId}
        aria-valuenow={clamped}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuetext={valueLabel}
        className={METER_PARTS.track}
      >
        <div
          className={`${METER_PARTS.fill} ${METER_PARTS.fill}--${resolved}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
