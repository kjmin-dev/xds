import { classes, rootAttributes, rootPart, type StackBaseProps } from "@acme/ui-core";
import type { ReactNode } from "react";
import { useDefaults } from "./Defaults.tsx";
import type { RootProps } from "./root.ts";

export type { StackAlign, StackGap, StackJustify, StackLayout } from "@acme/ui-core";

export type StackProps = StackBaseProps &
  RootProps & {
    children: ReactNode;
  };

/** Token-spaced vertical or horizontal layout stack enforcing design-system gap, alignment, and wrapping. */
export function Stack(props: StackProps) {
  const defaults = useDefaults("Stack");
  const {
    gap = "md",
    align = "stretch",
    justify = "start",
    wrap = false,
    children,
    className,
    style,
  } = props;
  const layout = props.layout ?? defaults.layout ?? "vertical";

  return (
    <div
      {...rootAttributes(props)}
      className={classes(rootPart("Stack"), className)}
      style={style}
      data-layout={layout}
      data-gap={gap}
      data-align={align}
      data-justify={justify}
      data-wrap={wrap ? "true" : undefined}
    >
      {children}
    </div>
  );
}
