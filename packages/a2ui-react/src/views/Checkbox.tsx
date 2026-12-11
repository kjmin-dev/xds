import { Checkbox } from "@acme/ui";
import { type View } from "./helpers.tsx";

export const view: View<"Checkbox"> = ({ props }) => (
  <Checkbox
    label={props.label}
    checked={props.checked ?? false}
    indeterminate={props.indeterminate}
    onChange={props.setChecked}
    disabled={props.disabled}
  />
);
