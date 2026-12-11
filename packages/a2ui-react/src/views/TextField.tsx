import { TextField } from "@acme/ui";
import { child, fieldError, type View } from "./helpers.tsx";

export const view: View<"TextField"> = ({ props, buildChild }) => (
  <TextField
    label={props.label ?? ""}
    value={props.value ?? ""}
    onChange={props.setValue}
    description={props.description}
    error={fieldError(props)}
    placeholder={props.placeholder}
    leading={child(buildChild, props.leading)}
    trailing={child(buildChild, props.trailing)}
    rows={props.rows}
    maxLength={props.maxLength}
    disabled={props.disabled}
    multiline={props.multiline}
    readOnly={props.readOnly}
    secure={props.secure}
  />
);
