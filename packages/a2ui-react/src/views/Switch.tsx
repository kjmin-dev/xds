import { Switch } from "@acme/ui";
import { type View } from "./helpers.tsx";

export const view: View<"Switch"> = ({ props }) => (
  <Switch
    label={props.label}
    checked={props.checked ?? false}
    onChange={props.setChecked}
    disabled={props.disabled}
  />
);
