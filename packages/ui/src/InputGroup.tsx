import {
  classes,
  INPUT_GROUP_PARTS,
  type InputGroupBaseProps,
  inputGroupClass,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import type { ReactNode } from "react";
import type { RootProps } from "./root.ts";

export type InputGroupProps = InputGroupBaseProps &
  RootProps & {
    children?: ReactNode;
  };

/** Wraps an input with leading or trailing text addons inside one shared frame and focus ring. */
export function InputGroup(props: InputGroupProps) {
  const {
    startAddon,
    endAddon,
    disabled = false,
    invalid = false,
    children,
    className,
    style,
  } = props;
  return (
    <div
      {...rootAttributes(props)}
      data-disabled={disabled ? "" : undefined}
      data-invalid={invalid ? "" : undefined}
      className={classes(rootPart("InputGroup"), inputGroupClass({ disabled, invalid }), className)}
      style={style}
    >
      {startAddon && <span className={INPUT_GROUP_PARTS.addonStart}>{startAddon}</span>}
      <div className={INPUT_GROUP_PARTS.control}>{children}</div>
      {endAddon && <span className={INPUT_GROUP_PARTS.addonEnd}>{endAddon}</span>}
    </div>
  );
}
