import { SearchField } from "@acme/ui";
import { send, type View } from "./helpers.tsx";

export const view: View<"SearchField"> = ({ props }) => (
  <SearchField
    label={props.label ?? ""}
    value={props.value ?? ""}
    onChange={props.setValue}
    onSubmit={send(props.onSubmit)}
    placeholder={props.placeholder}
    clearLabel={props.clearLabel}
    disabled={props.disabled}
    readOnly={props.readOnly}
  />
);
