import { Collapsible } from "@acme/ui";
import { children, type View } from "./helpers.tsx";

export const view: View<"Collapsible"> = ({ props, buildChild }) => (
  <Collapsible
    title={props.title ?? ""}
    open={props.open}
    disabled={props.disabled}
    onOpenChange={props.setOpen}
  >
    {children(buildChild, props.children)}
  </Collapsible>
);
