import { AlertDialog } from "@acme/ui";
import { send, type View } from "./helpers.tsx";

export const view: View<"AlertDialog"> = ({ props }) => (
  <AlertDialog
    open={props.open ?? false}
    title={props.title ?? ""}
    description={props.description}
    tone={props.tone}
    confirmLabel={props.confirmLabel}
    cancelLabel={props.cancelLabel}
    loading={props.loading}
    onConfirm={send(props.onConfirm)}
    onCancel={() => {
      props.setOpen(false);
      void props.onCancel?.();
    }}
    onOpenChange={props.setOpen}
  />
);
