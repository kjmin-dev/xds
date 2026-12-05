import { classes, type KbdBaseProps } from "@acme/ui-core";
import { type RootProps, rootAttributes } from "./root.ts";

export type KbdProps = KbdBaseProps & RootProps;

export function Kbd(props: KbdProps) {
  return (
    <kbd {...rootAttributes(props)} class={classes("acme-kbd", props.class)} style={props.style}>
      {props.label}
    </kbd>
  );
}
