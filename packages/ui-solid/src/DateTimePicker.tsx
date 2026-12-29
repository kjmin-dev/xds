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
  rootPart,
} from "@acme/ui-core";
import { createSignal, createUniqueId, Show } from "solid-js";
import { resetWithForm } from "./controllable.ts";
import { DatePicker } from "./DatePicker.tsx";
import { useDefaults } from "./Defaults.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
import { TimePicker } from "./TimePicker.tsx";

export type { DateTimePickerSize } from "@acme/ui-core";

export type DateTimePickerProps = DateTimePickerBaseProps &
  RootProps & {
    onValueChange?: (value: string) => void;
    /** Called when the person takes the day and the time away with the control of `clearable`. */
    onClear?: () => void;
  };

const ROOT = rootPart("DateTimePicker");

export function DateTimePicker(props: DateTimePickerProps) {
  const defaults = useDefaults("DateTimePicker");
  const labels = useLabels();
  const [uncontrolled, setUncontrolled] = createSignal(props.defaultValue ?? "");
  const labelId = createUniqueId();
  const descriptionId = createUniqueId();
  const errorId = createUniqueId();

  const current = () => (isControlled(props, "value") ? (props.value ?? "") : uncontrolled());
  const parts = () => parseDateTimeValue(current());
  const minParts = () => parseDateTimeValue(props.min);
  const maxParts = () => parseDateTimeValue(props.max);
  const limits = () => dateTimeLimits(parts().date, props.min, props.max);
  const size = () => props.size ?? defaults().size ?? "md";
  const describedBy = () => (props.error ? errorId : props.description ? descriptionId : undefined);

  const update = (chosen: Partial<DateTimeParts>) => {
    // A time chosen before any day is of the first one that can be chosen, if there is one.
    const first = firstDayToChoose(props.min, props.max, props.isDateUnavailable);
    if (!parts().date && !chosen.date && first === undefined) return;
    const next = chooseDateTime(parts(), chosen, props.min, props.max, first);
    if (!isControlled(props, "value")) setUncontrolled(next);
    props.onValueChange?.(next);
  };
  const clear = () => {
    if (!isControlled(props, "value")) setUncontrolled("");
    props.onClear?.();
  };

  let root: HTMLDivElement | undefined;
  resetWithForm(
    () => root,
    () => isControlled(props, "value"),
    () => setUncontrolled(props.defaultValue ?? ""),
  );

  return (
    <div
      {...rootAttributes(props)}
      ref={(element) => (root = element)}
      role="group"
      aria-labelledby={labelId}
      aria-describedby={describedBy()}
      data-size={size()}
      data-invalid={props.error ? "true" : undefined}
      data-disabled={props.disabled ? "true" : undefined}
      class={classes(ROOT, props.class)}
      style={props.style}
    >
      <span id={labelId} class={DATE_TIME_PICKER_PARTS.label}>
        {props.label}
      </span>
      <div class={DATE_TIME_PICKER_PARTS.controls}>
        <div class={DATE_TIME_PICKER_PARTS.slot}>
          <DatePicker
            label={nameLabel(labels().dateField, props.label)}
            value={(parts().date || undefined) as IsoDate | undefined}
            min={(minParts().date || undefined) as IsoDate | undefined}
            max={(maxParts().date || undefined) as IsoDate | undefined}
            isDateUnavailable={props.isDateUnavailable}
            placeholder={props.placeholder}
            disabled={props.disabled}
            clearable={props.clearable}
            onChange={(date) => update({ date })}
            onClear={clear}
          />
        </div>
        <div class={DATE_TIME_PICKER_PARTS.slot}>
          <TimePicker
            label={nameLabel(labels().timeField, props.label)}
            value={(parts().time || undefined) as IsoTime | undefined}
            min={limits().min as IsoTime | undefined}
            max={limits().max as IsoTime | undefined}
            step={props.step ?? 30}
            locale={props.use24Hour ? "en-GB" : undefined}
            disabled={props.disabled}
            onChange={(time) => update({ time })}
          />
        </div>
      </div>
      <Show when={props.name !== undefined}>
        <input type="hidden" name={props.name} value={current()} disabled={props.disabled} />
      </Show>
      <Show when={props.description && !props.error}>
        <p id={descriptionId} class={DATE_TIME_PICKER_PARTS.description}>
          {props.description}
        </p>
      </Show>
      <Show when={props.error}>
        <p id={errorId} role="alert" class={DATE_TIME_PICKER_PARTS.error}>
          {props.error}
        </p>
      </Show>
    </div>
  );
}
