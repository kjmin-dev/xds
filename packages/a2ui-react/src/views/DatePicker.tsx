import { DatePicker } from "@acme/ui";
import { day, fieldError, type View } from "./helpers.tsx";

export const view: View<"DatePicker"> = ({ props }) => (
  <DatePicker
    label={props.label ?? ""}
    value={day(props.value)}
    onChange={props.setValue}
    min={day(props.min)}
    max={day(props.max)}
    placeholder={props.placeholder}
    description={props.description}
    error={fieldError(props)}
    previousLabel={props.previousLabel}
    nextLabel={props.nextLabel}
    disabled={props.disabled}
    clearable={props.clearable}
    onClear={() => props.setValue("")}
  />
);
