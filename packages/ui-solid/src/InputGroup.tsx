import {
  classes,
  INPUT_GROUP_PARTS,
  type InputGroupBaseProps,
  inputGroupClass,
  rootPart,
} from "@acme/ui-core";
import { type Element, Show } from "solid-js";
import { type RootProps, rootAttributes } from "./root.ts";

export type InputGroupProps = InputGroupBaseProps &
  RootProps & {
    children?: Element;
  };

const ROOT = rootPart("InputGroup");

/** Wraps an input with leading or trailing text addons inside one shared frame and focus ring. */
export function InputGroup(props: InputGroupProps) {
  return (
    <div
      {...rootAttributes(props)}
      data-disabled={props.disabled ? "" : undefined}
      data-invalid={props.invalid ? "" : undefined}
      class={classes(
        ROOT,
        inputGroupClass({ disabled: props.disabled, invalid: props.invalid }),
        props.class,
      )}
      style={props.style}
    >
      <Show when={props.startAddon}>
        <span class={INPUT_GROUP_PARTS.addonStart}>{props.startAddon}</span>
      </Show>
      <div class={INPUT_GROUP_PARTS.control}>{props.children}</div>
      <Show when={props.endAddon}>
        <span class={INPUT_GROUP_PARTS.addonEnd}>{props.endAddon}</span>
      </Show>
    </div>
  );
}
