import { classes, manageToolbar, rootPart, type ToolbarBaseProps } from "@acme/ui-core";
import { createEffect, createSignal, type Element } from "solid-js";
import { type RootProps, rootAttributes } from "./root.ts";

export type { ToolbarOrientation } from "@acme/ui-core";

export type ToolbarProps = ToolbarBaseProps &
  RootProps & {
    children: Element;
  };

const ROOT = rootPart("Toolbar");

/**
 * A row of controls that is one stop of the Tab key, the control focused last. The arrow keys,
 * Home and End move between the controls, whichever they are.
 */
export function Toolbar(props: ToolbarProps) {
  const orientation = () => props.orientation ?? "horizontal";
  const [root, setRoot] = createSignal<HTMLDivElement>();
  createEffect(
    () => [root(), orientation()] as const,
    ([element, axis]) => (element ? manageToolbar(element, axis) : undefined),
  );

  return (
    <div
      {...rootAttributes(props)}
      ref={setRoot}
      role="toolbar"
      aria-label={props.label}
      aria-orientation={orientation()}
      data-orientation={orientation()}
      class={classes(ROOT, props.class)}
      style={props.style}
    >
      {props.children}
    </div>
  );
}
