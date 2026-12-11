import { PinInput } from "@acme/ui";
import { fieldError, type View } from "./helpers.tsx";

export const view: View<"PinInput"> = ({ props }) => (
  <PinInput
    label={props.label ?? ""}
    value={props.value ?? ""}
    onChange={props.setValue}
    length={props.length}
    type={props.type}
    mask={props.mask}
    otp={props.otp}
    description={props.description}
    error={fieldError(props)}
    disabled={props.disabled}
  />
);
