import {
  classes,
  PROGRESS_RING_PARTS as PARTS,
  type ProgressRingBaseProps,
  progressRingPercent,
  progressRingState,
} from "@acme/ui-core";
import { Show } from "solid-js";
import { useDefaults } from "./Defaults.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { ProgressRingSize } from "@acme/ui-core";

export type ProgressRingProps = ProgressRingBaseProps & RootProps;

/**
 * A determinate circular progress indicator, from 0 to 1, for uploads, downloads and timers.
 */
export function ProgressRing(props: ProgressRingProps) {
  const defaults = useDefaults("ProgressRing");
  const size = () => props.size ?? defaults().size ?? "md";
  const percent = () => progressRingPercent(props.value);
  const state = () => progressRingState(percent());

  return (
    <div
      {...rootAttributes(props)}
      class={classes("acme-progress-ring", props.class)}
      style={props.style}
      data-size={size()}
      data-value={percent()}
      data-max={100}
      data-state={state()}
    >
      <svg
        role="progressbar"
        aria-label={props.label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent()}
        aria-valuetext={`${percent()}%`}
        data-state={state()}
        class={PARTS.circle}
      >
        <circle class={PARTS.track} />
        <circle class={PARTS.range} style={{ "--percent": String(percent()) }} />
      </svg>
      <Show when={props.showValue}>
        <span aria-hidden="true" class={PARTS.value}>
          {percent()}%
        </span>
      </Show>
    </div>
  );
}
