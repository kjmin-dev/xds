import { Calendar } from "@acme/ui";
import { day, type View } from "./helpers.tsx";

export const view: View<"Calendar"> = ({ props }) => (
  <Calendar
    label={props.label ?? ""}
    value={day(props.value)}
    onChange={props.setValue}
    min={day(props.min)}
    max={day(props.max)}
    disabled={props.disabled}
    previousLabel={props.previousLabel}
    nextLabel={props.nextLabel}
  />
);
