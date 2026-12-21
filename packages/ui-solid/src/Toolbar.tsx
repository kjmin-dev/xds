import { classes, moveToolbarFocus, rootPart, type ToolbarBaseProps } from "@acme/ui-core";
import type { Element } from "solid-js";
import { type RootProps, rootAttributes } from "./root.ts";

export type { ToolbarOrientation } from "@acme/ui-core";

export type ToolbarProps = ToolbarBaseProps &
  RootProps & {
    children: Element;
  };

const ROOT = rootPart("Toolbar");

export function Toolbar(props: ToolbarProps) {
  const orientation = () => props.orientation ?? "horizontal";
  let rootEl: HTMLDivElement | undefined;

  return (
    <div
      {...rootAttributes(props)}
      ref={(el) => {
        rootEl = el;
      }}
      role="toolbar"
      aria-label={props.label}
      aria-orientation={orientation()}
      tabindex={-1}
      data-orientation={orientation()}
      class={classes(ROOT, props.class)}
      style={props.style}
      onKeyDown={(event) => moveToolbarFocus(rootEl ?? null, event, orientation())}
    >
      {props.children}
    </div>
  );
}
