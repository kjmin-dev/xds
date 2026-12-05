import {
  classes,
  PROGRESS_RING_PARTS as PARTS,
  type ProgressRingBaseProps,
  progressRingMachineProps,
  progressRingPercent,
  rootAttributes,
} from "@acme/ui-core";
import * as progress from "@zag-js/progress";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import { useId } from "react";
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
  const id = useId();
  const service = useMachine(progress.machine, {
    id,
    ...progressRingMachineProps(value),
  });
  const api = progress.connect(service, normalizeProps);
  const { "aria-labelledby": _labelledBy, ...circleProps } = api.getCircleProps();
  const percent = progressRingPercent(value);

  return (
    <div
      {...mergeProps(api.getRootProps(), {
        ...rootAttributes(props),
        className: classes("acme-progress-ring", className),
        style,
      })}
      data-size={size}
    >
      <svg {...circleProps} aria-label={label} className={PARTS.circle}>
        <circle {...api.getCircleTrackProps()} className={PARTS.track} />
        <circle {...api.getCircleRangeProps()} className={PARTS.range} />
      </svg>
      {showValue && (
        <span aria-hidden="true" className={PARTS.value}>
          {percent}%
        </span>
      )}
    </div>
  );
}
