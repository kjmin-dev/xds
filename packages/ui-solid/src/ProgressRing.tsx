import {
  classes,
  PROGRESS_RING_PARTS as PARTS,
  type ProgressRingBaseProps,
  progressRingMachineProps,
  progressRingPercent,
} from "@acme/ui-core";
import type { JSX } from "@solidjs/web";
import * as progress from "@zag-js/progress";
import { normalizeProps, useMachine } from "@zag-js/solid";
import { createMemo, createUniqueId, Show } from "solid-js";
import { useDefaults } from "./Defaults.tsx";
import { type RootProps, rootAttributes, withStyle } from "./root.ts";

export type { ProgressRingSize } from "@acme/ui-core";

export type ProgressRingProps = ProgressRingBaseProps & RootProps;

/**
 * A determinate circular progress indicator, from 0 to 1, for uploads, downloads and timers.
 */
export function ProgressRing(props: ProgressRingProps) {
  const defaults = useDefaults("ProgressRing");
  const size = () => props.size ?? defaults().size ?? "md";
  const id = createUniqueId();
  const service = useMachine(progress.machine, () => ({
    id,
    ...progressRingMachineProps(props.value),
  }));
  const api = createMemo(() => progress.connect(service, normalizeProps));
  const root = withStyle(
    () => api().getRootProps(),
    () => props.style,
    rootAttributes(props),
  );
  const circleProps = createMemo(() => {
    const { "aria-labelledby": _labelledBy, ...rest } = api().getCircleProps();
    return rest as JSX.SVGAttributes<SVGSVGElement>;
  });
  const percent = () => progressRingPercent(props.value);

  return (
    <div {...root} class={classes("acme-progress-ring", props.class)} data-size={size()}>
      <svg {...circleProps()} aria-label={props.label} class={PARTS.circle}>
        <circle {...api().getCircleTrackProps()} class={PARTS.track} />
        <circle {...api().getCircleRangeProps()} class={PARTS.range} />
      </svg>
      <Show when={props.showValue}>
        <span aria-hidden="true" class={PARTS.value}>
          {percent()}%
        </span>
      </Show>
    </div>
  );
}
