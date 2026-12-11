import { Popover } from "@acme/ui";
import { child, children, type View } from "./helpers.tsx";

export const view: View<"Popover"> = ({ props, buildChild }) => (
  <Popover
    open={props.open ?? false}
    onOpenChange={props.setOpen}
    title={props.title ?? ""}
    trigger={child(buildChild, props.trigger)}
    placement={props.placement}
    closeLabel={props.closeLabel}
  >
    {children(buildChild, props.children)}
  </Popover>
);
