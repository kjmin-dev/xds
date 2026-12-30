import {
  DATE_TIME_PICKER_PARTS,
  type DateTimePickerBaseProps,
  classes,
  chooseDateTime,
  type DateTimeParts,
  dateTimeLimits,
  firstDayToChoose,
  isControlled,
  type IsoDate,
  type IsoTime,
  nameLabel,
  parseDateTimeValue,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { useId, useRef, useState } from "react";
import { useFormReset } from "./controllable.ts";
import { DatePicker } from "./DatePicker.tsx";
import { useDefaults } from "./Defaults.tsx";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";
import { TimePicker } from "./TimePicker.tsx";

export type { DateTimePickerSize } from "@acme/ui-core";

export type DateTimePickerProps = DateTimePickerBaseProps &
  RootProps & {
    onValueChange?: (value: string) => void;
    /** Called when the person takes the day and the time away with the control of `clearable`. */
    onClear?: () => void;
  };

/** Combined date and time picker producing a local ISO datetime (`YYYY-MM-DDTHH:mm`). */
export function DateTimePicker(props: DateTimePickerProps) {
  const defaults = useDefaults("DateTimePicker");
  const labels = useLabels();
  const {
    label,
    defaultValue = "",
    min,
    max,
    isDateUnavailable,
    step = 30,
    use24Hour,
    placeholder,
    description,
    error,
    name,
    disabled = false,
    clearable,
    onValueChange,
    onClear,
    className,
    style,
  } = props;
  const size = props.size ?? defaults.size ?? "md";

  const controlled = isControlled(props, "value");
  const [uncontrolled, setUncontrolled] = useState(defaultValue);
  const current = controlled ? (props.value ?? "") : uncontrolled;
  const rootRef = useRef<HTMLDivElement>(null);
  useFormReset(rootRef, controlled, () => setUncontrolled(defaultValue));
  const parts = parseDateTimeValue(current);
  const minParts = parseDateTimeValue(min);
  const maxParts = parseDateTimeValue(max);
  const limits = dateTimeLimits(parts.date, min, max);
  const labelId = useId();
  const descriptionId = useId();
  const errorId = useId();

  const update = (chosen: Partial<DateTimeParts>) => {
    // A time chosen before any day is of the first one that can be chosen, if there is one.
    const first = firstDayToChoose(min, max, isDateUnavailable);
    if (!parts.date && !chosen.date && first === undefined) return;
    const next = chooseDateTime(parts, chosen, min, max, first);
    if (!controlled) setUncontrolled(next);
    onValueChange?.(next);
  };
  const clear = () => {
    if (!controlled) setUncontrolled("");
    onClear?.();
  };

  const describedBy = error ? errorId : description ? descriptionId : undefined;

  return (
    <div
      {...rootAttributes(props)}
      ref={rootRef}
      role="group"
      aria-labelledby={labelId}
      aria-describedby={describedBy}
      data-size={size}
      data-invalid={error ? "true" : undefined}
      data-disabled={disabled ? "true" : undefined}
      className={classes(rootPart("DateTimePicker"), className)}
      style={style}
    >
      <span id={labelId} className={DATE_TIME_PICKER_PARTS.label}>
        {label}
      </span>
      <div className={DATE_TIME_PICKER_PARTS.controls}>
        <div className={DATE_TIME_PICKER_PARTS.slot}>
          <DatePicker
            label={nameLabel(labels.dateField, label)}
            value={(parts.date || undefined) as IsoDate | undefined}
            min={(minParts.date || undefined) as IsoDate | undefined}
            max={(maxParts.date || undefined) as IsoDate | undefined}
            isDateUnavailable={isDateUnavailable}
            placeholder={placeholder}
            disabled={disabled}
            clearable={clearable}
            onChange={(date) => update({ date })}
            onClear={clear}
          />
        </div>
        <div className={DATE_TIME_PICKER_PARTS.slot}>
          <TimePicker
            label={nameLabel(labels.timeField, label)}
            value={(parts.time || undefined) as IsoTime | undefined}
            min={limits.min as IsoTime | undefined}
            max={limits.max as IsoTime | undefined}
            step={step}
            locale={use24Hour ? "en-GB" : undefined}
            disabled={disabled}
            onChange={(time) => update({ time })}
          />
        </div>
      </div>
      {name !== undefined && (
        <input type="hidden" name={name} value={current} disabled={disabled} />
      )}
      {description && !error && (
        <p id={descriptionId} className={DATE_TIME_PICKER_PARTS.description}>
          {description}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className={DATE_TIME_PICKER_PARTS.error}>
          {error}
        </p>
      )}
    </div>
  );
}
