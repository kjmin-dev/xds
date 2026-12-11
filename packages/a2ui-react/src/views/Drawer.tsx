import { Drawer } from "@acme/ui";
import { children, type View } from "./helpers.tsx";

export const view: View<"Drawer"> = ({ props, buildChild }) => (
  <Drawer
    title={props.title ?? ""}
    open={props.open ?? false}
    side={props.side}
    description={props.description}
    dismissible={props.dismissible}
    closeLabel={props.closeLabel}
    actions={children(buildChild, props.actions)}
    onClose={() => {
      props.setOpen(false);
      void props.onClose?.();
    }}
  >
    {children(buildChild, props.children)}
  </Drawer>
);
