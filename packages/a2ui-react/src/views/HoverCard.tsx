import { HoverCard } from "@acme/ui";
import { child, children, type View } from "./helpers.tsx";

export const view: View<"HoverCard"> = ({ props, buildChild }) => (
  <HoverCard
    trigger={child(buildChild, props.trigger)}
    placement={props.placement}
    openDelay={props.openDelay}
    closeDelay={props.closeDelay}
    open={props.open ?? false}
    onOpenChange={props.setOpen}
  >
    {children(buildChild, props.children)}
  </HoverCard>
);
