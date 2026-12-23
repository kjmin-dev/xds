import {
  classes,
  manageToolbar,
  rootAttributes,
  rootPart,
  type ToolbarBaseProps,
} from "@acme/ui-core";
import { type ReactNode, useLayoutEffect, useRef } from "react";
import type { RootProps } from "./root.ts";

export type { ToolbarOrientation } from "@acme/ui-core";

export type ToolbarProps = ToolbarBaseProps &
  RootProps & {
    children: ReactNode;
  };

/**
 * A row of controls that is one stop of the Tab key, the control focused last. The arrow keys,
 * Home and End move between the controls, whichever they are.
 */
export function Toolbar(props: ToolbarProps) {
  const { label, orientation = "horizontal", children, className, style } = props;
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(
    () => (root.current ? manageToolbar(root.current, orientation) : undefined),
    [orientation],
  );

  return (
    <div
      {...rootAttributes(props)}
      ref={root}
      role="toolbar"
      aria-label={label}
      aria-orientation={orientation}
      data-orientation={orientation}
      className={classes(rootPart("Toolbar"), className)}
      style={style}
    >
      {children}
    </div>
  );
}
