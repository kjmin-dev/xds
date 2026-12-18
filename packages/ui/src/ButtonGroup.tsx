import {
  type ButtonGroupBaseProps,
  buttonGroupClass,
  classes,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import type { ReactNode } from "react";
import type { RootProps } from "./root.ts";

export type { ButtonGroupOrientation } from "@acme/ui-core";

export type ButtonGroupProps = ButtonGroupBaseProps &
  RootProps & {
    children?: ReactNode;
  };

/** Groups related buttons in a horizontal or vertical strip with optional attached borders. */
export function ButtonGroup(props: ButtonGroupProps) {
  const { label, orientation = "horizontal", attached = false, children, className, style } = props;
  return (
    <div
      {...rootAttributes(props)}
      role="group"
      aria-label={label}
      className={classes(
        rootPart("ButtonGroup"),
        buttonGroupClass({ orientation, attached }),
        className,
      )}
      style={style}
    >
      {children}
    </div>
  );
}
