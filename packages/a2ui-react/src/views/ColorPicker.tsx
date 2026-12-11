import { ColorPicker } from "@acme/ui";
import { fieldError, type View } from "./helpers.tsx";

export const view: View<"ColorPicker"> = ({ props }) => (
  <ColorPicker
    label={props.label ?? ""}
    value={props.value}
    swatches={props.swatches}
    description={props.description}
    error={fieldError(props)}
    disabled={props.disabled}
    onChange={props.setValue}
  />
);
