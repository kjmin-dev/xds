<script setup lang="ts">
import {
  DATE_TIME_PICKER_PARTS,
  type DateTimePickerBaseProps,
  chooseDateTime,
  type DateTimeParts,
  dateTimeLimits,
  firstDayToChoose,
  type IsoDate,
  type IsoTime,
  nameLabel,
  parseDateTimeValue,
  rootPart,
} from "@acme/ui-core";
import { computed, ref, useId, useTemplateRef } from "vue";
import { useFormReset } from "./controlled.ts";
import DatePicker from "./DatePicker.vue";
import { useDefaults } from "./defaults.ts";
import { useLabels } from "./labels.ts";
import TimePicker from "./TimePicker.vue";

export type { DateTimePickerSize } from "@acme/ui-core";
export type DateTimePickerProps = DateTimePickerBaseProps;

const props = withDefaults(defineProps<DateTimePickerProps>(), {
  value: undefined,
  defaultValue: "",
  step: 30,
  name: undefined,
  disabled: false,
});
const emit = defineEmits<{
  valueChange: [value: string];
  /** The person took the day and the time away with the control of `clearable`. */
  clear: [];
}>();

const defaults = useDefaults("DateTimePicker", () => ({ size: props.size }));
const labels = useLabels();
const uncontrolled = ref(props.defaultValue);
const root = useTemplateRef<HTMLDivElement>("root");
useFormReset(
  () => root.value,
  () => props.value !== undefined,
  () => (uncontrolled.value = props.defaultValue),
);
const labelId = useId();
const descriptionId = useId();
const errorId = useId();

const current = computed(() => (props.value !== undefined ? props.value : uncontrolled.value));
const parts = computed(() => parseDateTimeValue(current.value));
const minParts = computed(() => parseDateTimeValue(props.min));
const maxParts = computed(() => parseDateTimeValue(props.max));
const limits = computed(() => dateTimeLimits(parts.value.date, props.min, props.max));
const resolvedSize = computed(() => defaults.value.size ?? "md");
const describedBy = computed(() =>
  props.error ? errorId : props.description ? descriptionId : undefined,
);

const update = (chosen: Partial<DateTimeParts>) => {
  // A time chosen before any day is of the first one that can be chosen, if there is one.
  const first = firstDayToChoose(props.min, props.max, props.isDateUnavailable);
  if (!parts.value.date && !chosen.date && first === undefined) return;
  const next = chooseDateTime(parts.value, chosen, props.min, props.max, first);
  if (props.value === undefined) uncontrolled.value = next;
  emit("valueChange", next);
};
const clear = () => {
  // Also while the app keeps the value: one that clears it to `undefined` leaves it to the picker,
  // which may still hold what was chosen before the app gave any.
  uncontrolled.value = "";
  emit("clear");
};
</script>

<template>
  <div
    ref="root"
    role="group"
    :aria-labelledby="labelId"
    :aria-describedby="describedBy"
    :data-size="resolvedSize"
    :data-invalid="error ? 'true' : undefined"
    :data-disabled="disabled ? 'true' : undefined"
    :class="rootPart('DateTimePicker')"
  >
    <span :id="labelId" :class="DATE_TIME_PICKER_PARTS.label">{{ label }}</span>
    <div :class="DATE_TIME_PICKER_PARTS.controls">
      <div :class="DATE_TIME_PICKER_PARTS.slot">
        <DatePicker
          :label="nameLabel(labels.dateField, label)"
          :value="(parts.date || undefined) as IsoDate | undefined"
          :min="(minParts.date || undefined) as IsoDate | undefined"
          :max="(maxParts.date || undefined) as IsoDate | undefined"
          :is-date-unavailable="isDateUnavailable"
          :placeholder="placeholder"
          :disabled="disabled"
          :clearable="clearable"
          @update:value="update({ date: $event })"
          @clear="clear"
        />
      </div>
      <div :class="DATE_TIME_PICKER_PARTS.slot">
        <TimePicker
          :label="nameLabel(labels.timeField, label)"
          :value="(parts.time || undefined) as IsoTime | undefined"
          :min="limits.min as IsoTime | undefined"
          :max="limits.max as IsoTime | undefined"
          :step="step"
          :locale="use24Hour ? 'en-GB' : undefined"
          :disabled="disabled"
          @update:value="update({ time: $event })"
        />
      </div>
    </div>
    <input
      v-if="name !== undefined"
      type="hidden"
      :name="name"
      :value="current"
      :disabled="disabled"
    />
    <p v-if="description && !error" :id="descriptionId" :class="DATE_TIME_PICKER_PARTS.description">
      {{ description }}
    </p>
    <p v-if="error" :id="errorId" role="alert" :class="DATE_TIME_PICKER_PARTS.error">
      {{ error }}
    </p>
  </div>
</template>
