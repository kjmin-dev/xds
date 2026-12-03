import {
  type ChipBarBaseProps,
  chipBarClass,
  classes,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import type { ReactNode } from "react";
import type { RootProps } from "./root.ts";

export type ChipBarProps = ChipBarBaseProps &
  RootProps & {
    /** The chips. Which of them are selected is the app's business: the bar holds no state. */
    children: ReactNode;
  };

/**
 * One row of chips. It scrolls sideways when the chips do not fit and never wraps, so the
 * content under it stays where it is.
 */
export function ChipBar(props: ChipBarProps) {
  const { label, className, style, children } = props;
  return (
    // A group, not a fieldset: a fieldset cannot be a scrolling flex row in every browser.
    <div
      {...rootAttributes(props)}
      role="group"
      aria-label={label}
      className={classes(rootPart("ChipBar"), chipBarClass, className)}
      style={style}
    >
      {children}
    </div>
  );
}
