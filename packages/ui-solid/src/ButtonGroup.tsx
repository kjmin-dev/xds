import { type ButtonGroupBaseProps, buttonGroupClass, classes, rootPart } from "@acme/ui-core";
import type { Element } from "solid-js";
import { type RootProps, rootAttributes } from "./root.ts";

export type { ButtonGroupOrientation } from "@acme/ui-core";

export type ButtonGroupProps = ButtonGroupBaseProps &
  RootProps & {
    children?: Element;
  };

const ROOT = rootPart("ButtonGroup");

/** Groups related buttons in a horizontal or vertical strip with optional attached borders. */
export function ButtonGroup(props: ButtonGroupProps) {
  return (
    <div
      {...rootAttributes(props)}
      role="group"
      aria-label={props.label}
      class={classes(
        ROOT,
        buttonGroupClass({ orientation: props.orientation, attached: props.attached }),
        props.class,
      )}
      style={props.style}
    >
      {props.children}
    </div>
  );
}
