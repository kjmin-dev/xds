import { Dialog } from "@acme/ui";
import { children, type View } from "./helpers.tsx";

export const view: View<"Dialog"> = ({ props, buildChild }) => (
  <Dialog
    open={props.open ?? false}
    title={props.title ?? ""}
    description={props.description}
    dismissible={props.dismissible}
    actions={children(buildChild, props.actions)}
    onClose={() => {
      props.setOpen(false);
      void props.onClose?.();
    }}
  >
    {children(buildChild, props.children)}
  </Dialog>
);
