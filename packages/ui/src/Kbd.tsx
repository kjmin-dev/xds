import { classes, type KbdBaseProps, rootAttributes } from "@acme/ui-core";
import type { RootProps } from "./root.ts";

export type KbdProps = KbdBaseProps & RootProps;

export function Kbd(props: KbdProps) {
  return (
    <kbd
      {...rootAttributes(props)}
      className={classes("acme-kbd", props.className)}
      style={props.style}
    >
      {props.label}
    </kbd>
  );
}
