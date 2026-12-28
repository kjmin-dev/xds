import { classes, dividerClass, rootAttributes, rootPart } from "@acme/ui-core";
import type { RootProps } from "./root.ts";

export type DividerProps = RootProps;

/** A line between groups of content. Decorative lines use the low-contrast border color. */
export function Divider(props: DividerProps) {
  const { className, style } = props;
  return (
    <hr
      role="presentation"
      {...rootAttributes(props)}
      className={classes(rootPart("Divider"), dividerClass, className)}
      style={style}
    />
  );
}
