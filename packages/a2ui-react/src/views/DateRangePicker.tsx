import { DateRangePicker } from "@acme/ui";
import { day, fieldError, type View } from "./helpers.tsx";

export const view: View<"DateRangePicker"> = ({ props }) => {
  const start = day(props.value?.start);
  const end = day(props.value?.end);
  return (
    <DateRangePicker
      label={props.label ?? ""}
      value={start && end && start <= end ? { start, end } : undefined}
      onChange={props.setValue}
      min={day(props.min)}
      max={day(props.max)}
      minLength={props.minLength}
      maxLength={props.maxLength}
      placeholder={props.placeholder}
      description={props.description}
      error={fieldError(props)}
      startLabel={props.startLabel}
      endLabel={props.endLabel}
      previousLabel={props.previousLabel}
      nextLabel={props.nextLabel}
      // `doneLabel` names the button of the touch clients' sheet, which the popup has not.
      disabled={props.disabled}
      clearable={props.clearable}
      onClear={() => props.setValue(undefined)}
    />
  );
};
