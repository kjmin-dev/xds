import {
  classes,
  type ProgressBarBaseProps,
  progressBarClass,
  progressBarState,
  rootPart,
} from "@acme/ui-core";
import { type RootProps, rootAttributes } from "./root.ts";

export type ProgressBarProps = ProgressBarBaseProps & RootProps;

const ROOT = rootPart("ProgressBar");

/**
 * How far along something is, from 0 to 1. Without a value the work is of unknown length.
 * `label` says what is progressing; a screen reader reads it with the percentage.
 */
export function ProgressBar(props: ProgressBarProps) {
  const state = () => progressBarState(props.value);
  return (
    <div
      {...rootAttributes(props)}
      role="progressbar"
      aria-label={props.label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={state().percent}
      class={classes(ROOT, progressBarClass, props.class)}
      style={props.style}
    >
      <div class={state().fill} style={{ width: state().width }} />
    </div>
  );
}
