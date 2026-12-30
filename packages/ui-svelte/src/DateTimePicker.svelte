<script module lang="ts">
  import type { DateTimePickerBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { DateTimePickerSize } from "@acme/ui-core";

  export type DateTimePickerProps = DateTimePickerBaseProps &
    RootProps & {
      onValueChange?: (value: string) => void;
      /** Called when the person takes the day and the time away with the control of `clearable`. */
      onClear?: () => void;
    };
</script>

<script lang="ts">
  import {
    DATE_TIME_PICKER_PARTS,
    classes,
    chooseDateTime,
    type DateTimeParts,
    dateTimeLimits,
    firstDayToChoose,
    type IsoDate,
    type IsoTime,
    nameLabel,
    parseDateTimeValue,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";
  import { untrack } from "svelte";
  import { followFormReset } from "./controllable.svelte.ts";
  import DatePicker from "./DatePicker.svelte";
  import { useDefaults } from "./defaults.svelte.ts";
  import { useLabels } from "./labels.svelte.ts";
  import TimePicker from "./TimePicker.svelte";

  let {
    label,
    value,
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
    size,
    onValueChange,
    onClear,
    class: className,
    style,
    ...rest
  }: DateTimePickerProps = $props();

  const defaults = useDefaults("DateTimePicker");
  const labels = useLabels();
  let uncontrolled = $state(untrack(() => defaultValue));
  let root = $state<HTMLDivElement>();
  followFormReset(() => root, {
    get controlled() {
      return value !== undefined;
    },
    reset: () => (uncontrolled = defaultValue),
  });
  const baseId = $props.id();
  const labelId = `${baseId}-label`;
  const descriptionId = `${baseId}-desc`;
  const errorId = `${baseId}-err`;

  const current = $derived(value !== undefined ? value : uncontrolled);
  const parts = $derived(parseDateTimeValue(current));
  const minParts = $derived(parseDateTimeValue(min));
  const maxParts = $derived(parseDateTimeValue(max));
  const limits = $derived(dateTimeLimits(parts.date, min, max));
  const effectiveSize = $derived(size ?? defaults().size ?? "md");
  const describedBy = $derived(error ? errorId : description ? descriptionId : undefined);

  function update(chosen: Partial<DateTimeParts>) {
    // A time chosen before any day is of the first one that can be chosen, if there is one.
    const first = firstDayToChoose(min, max, isDateUnavailable);
    if (!parts.date && !chosen.date && first === undefined) return;
    const next = chooseDateTime(parts, chosen, min, max, first);
    if (value === undefined) uncontrolled = next;
    onValueChange?.(next);
  }
  function clear() {
    // Also while the app keeps the value: one that clears it to `undefined` leaves it to the
    // picker, which may still hold what was chosen before the app gave any.
    uncontrolled = "";
    onClear?.();
  }
</script>

<div
  {...rootAttributes(rest)}
  bind:this={root}
  role="group"
  aria-labelledby={labelId}
  aria-describedby={describedBy}
  data-size={effectiveSize}
  data-invalid={error ? "true" : undefined}
  data-disabled={disabled ? "true" : undefined}
  class={classes(rootPart("DateTimePicker"), className)}
  {style}
>
  <span id={labelId} class={DATE_TIME_PICKER_PARTS.label}>{label}</span>
  <div class={DATE_TIME_PICKER_PARTS.controls}>
    <div class={DATE_TIME_PICKER_PARTS.slot}>
      <DatePicker
        label={nameLabel(labels().dateField, label)}
        value={(parts.date || undefined) as IsoDate | undefined}
        min={(minParts.date || undefined) as IsoDate | undefined}
        max={(maxParts.date || undefined) as IsoDate | undefined}
        {isDateUnavailable}
        {placeholder}
        {disabled}
        {clearable}
        onChange={(date) => update({ date })}
        onClear={clear}
      />
    </div>
    <div class={DATE_TIME_PICKER_PARTS.slot}>
      <TimePicker
        label={nameLabel(labels().timeField, label)}
        value={(parts.time || undefined) as IsoTime | undefined}
        min={limits.min as IsoTime | undefined}
        max={limits.max as IsoTime | undefined}
        {step}
        locale={use24Hour ? "en-GB" : undefined}
        {disabled}
        onChange={(time) => update({ time })}
      />
    </div>
  </div>
  {#if name !== undefined}
    <input type="hidden" {name} value={current} {disabled} />
  {/if}
  {#if description && !error}
    <p id={descriptionId} class={DATE_TIME_PICKER_PARTS.description}>{description}</p>
  {/if}
  {#if error}
    <p id={errorId} role="alert" class={DATE_TIME_PICKER_PARTS.error}>{error}</p>
  {/if}
</div>
