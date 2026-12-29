import { TimePicker } from "@acme/ui";
import { time, fieldError, type View } from "./helpers.tsx";

export const view: View<"TimePicker"> = ({ props }) => (
  <TimePicker
    label={props.label ?? ""}
    value={time(props.value)}
    onChange={props.setValue}
    min={time(props.min)}
    max={time(props.max)}
    step={props.step}
    placeholder={props.placeholder}
    description={props.description}
    error={fieldError(props)}
    disabled={props.disabled}
    clearable={props.clearable}
    onClear={() => props.setValue("")}
  />
);
