import { DateTimePicker } from "@acme/ui";
import { fieldError, type View } from "./helpers.tsx";

export const view: View<"DateTimePicker"> = ({ props }) => (
  <DateTimePicker
    label={props.label ?? ""}
    value={props.value}
    onValueChange={props.setValue}
    min={props.min}
    max={props.max}
    step={props.step}
    use24Hour={props.use24Hour}
    placeholder={props.placeholder}
    description={props.description}
    error={fieldError(props)}
    disabled={props.disabled}
    clearable={props.clearable}
    onClear={() => props.setValue("")}
    size={props.size}
  />
);
