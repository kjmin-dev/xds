import {
  classes,
  moveToolbarFocus,
  rootAttributes,
  rootPart,
  type ToolbarBaseProps,
} from "@acme/ui-core";
import { type ReactNode, useRef } from "react";
import type { RootProps } from "./root.ts";

export type { ToolbarOrientation } from "@acme/ui-core";

export type ToolbarProps = ToolbarBaseProps &
  RootProps & {
    children: ReactNode;
  };

/** Single tab-stop toolbar grouping related action controls with roving arrow-key focus. */
export function Toolbar(props: ToolbarProps) {
  const { label, orientation = "horizontal", children, className, style } = props;
  const rootRef = useRef<HTMLDivElement>(null);

  return (
    <div
      {...rootAttributes(props)}
      ref={rootRef}
      role="toolbar"
      aria-label={label}
      aria-orientation={orientation}
      tabIndex={-1}
      data-orientation={orientation}
      className={classes(rootPart("Toolbar"), className)}
      style={style}
      onKeyDown={(event) => moveToolbarFocus(rootRef.current, event.nativeEvent, orientation)}
    >
      {children}
    </div>
  );
}
