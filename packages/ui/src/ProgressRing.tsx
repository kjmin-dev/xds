import {
  classes,
  PROGRESS_RING_PARTS as PARTS,
  type ProgressRingBaseProps,
  progressRingPercent,
  progressRingState,
  rootAttributes,
} from "@acme/ui-core";
import type { CSSProperties } from "react";
import { useDefaults } from "./Defaults.tsx";
import type { RootProps } from "./root.ts";

export type { ProgressRingSize } from "@acme/ui-core";

export type ProgressRingProps = ProgressRingBaseProps & RootProps;

/**
 * A determinate circular progress indicator, from 0 to 1, for uploads, downloads and timers.
 */
export function ProgressRing(props: ProgressRingProps) {
  const defaults = useDefaults("ProgressRing");
  const { value, label, size: givenSize, showValue = false, className, style } = props;
  const size = givenSize ?? defaults.size ?? "md";
  const percent = progressRingPercent(value);
  const state = progressRingState(percent);

  return (
    <div
      {...rootAttributes(props)}
      className={classes("acme-progress-ring", className)}
      style={style}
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
        className={PARTS.circle}
      >
        <circle className={PARTS.track} />
        <circle className={PARTS.range} style={{ "--percent": percent } as CSSProperties} />
      </svg>
      {showValue && (
        <span aria-hidden="true" className={PARTS.value}>
          {percent}%
        </span>
      )}
    </div>
  );
}
