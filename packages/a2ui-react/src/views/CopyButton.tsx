import { CopyButton } from "@acme/ui";
import { send, type View } from "./helpers.tsx";

export const view: View<"CopyButton"> = ({ props }) => (
  <CopyButton
    value={props.value ?? ""}
    label={props.label}
    copiedLabel={props.copiedLabel}
    variant={props.variant}
    size={props.size}
    disabled={props.disabled}
    copiedDuration={props.copiedDuration}
    onCopy={send(props.onCopy)}
  />
);
