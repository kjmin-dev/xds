import {
  classes,
  type ProgressBarBaseProps,
  progressBarClass,
  progressBarState,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import type { RootProps } from "./root.ts";

export type ProgressBarProps = ProgressBarBaseProps & RootProps;

/**
 * How far along something is, from 0 to 1. Without a value the work is of unknown length.
 * `label` says what is progressing; a screen reader reads it with the percentage.
 */
export function ProgressBar(props: ProgressBarProps) {
  const { value, label, className, style } = props;
  const { percent, fill, width } = progressBarState(value);
  return (
    <div
      {...rootAttributes(props)}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={classes(rootPart("ProgressBar"), progressBarClass, className)}
      style={style}
    >
      <div className={fill} style={{ width }} />
    </div>
  );
}
