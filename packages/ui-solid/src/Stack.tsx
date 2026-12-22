import { classes, rootPart, type StackBaseProps } from "@acme/ui-core";
import type { Element } from "solid-js";
import { useDefaults } from "./Defaults.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { StackAlign, StackGap, StackJustify, StackLayout } from "@acme/ui-core";

export type StackProps = StackBaseProps &
  RootProps & {
    children: Element;
  };

const ROOT = rootPart("Stack");

export function Stack(props: StackProps) {
  const defaults = useDefaults("Stack");
  const layout = () => props.layout ?? defaults().layout ?? "vertical";

  return (
    <div
      {...rootAttributes(props)}
      class={classes(ROOT, props.class)}
      style={props.style}
      data-layout={layout()}
      data-gap={props.gap ?? "md"}
      data-align={props.align ?? "stretch"}
      data-justify={props.justify ?? "start"}
      data-wrap={props.wrap ? "true" : undefined}
    >
      {props.children}
    </div>
  );
}
