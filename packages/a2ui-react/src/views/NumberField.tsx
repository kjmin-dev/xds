import { NumberField } from "@acme/ui";
import { fieldError, type View } from "./helpers.tsx";

export const view: View<"NumberField"> = ({ props }) => (
  <NumberField
    label={props.label ?? ""}
    value={props.value ?? null}
    onChange={props.setValue}
    min={props.min}
    max={props.max}
    step={props.step}
    locale={props.locale}
    description={props.description}
    error={fieldError(props)}
    disabled={props.disabled}
  />
);
