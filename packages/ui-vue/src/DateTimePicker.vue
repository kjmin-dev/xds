<script setup lang="ts">
import {
  DATE_TIME_PICKER_PARTS,
  type DateTimePickerBaseProps,
  formatDateTimeValue,
  type IsoDate,
  type IsoTime,
  parseDateTimeValue,
  rootPart,
} from "@acme/ui-core";
import { computed, ref, useId } from "vue";
import DatePicker from "./DatePicker.vue";
import { useDefaults } from "./defaults.ts";
import TimePicker from "./TimePicker.vue";

export type { DateTimePickerSize } from "@acme/ui-core";
export type DateTimePickerProps = DateTimePickerBaseProps;

const props = withDefaults(defineProps<DateTimePickerProps>(), {
  value: undefined,
  defaultValue: "",
  step: 30,
  disabled: false,
});
const emit = defineEmits<{
  valueChange: [value: string];
}>();

const defaults = useDefaults("DateTimePicker", () => ({ size: props.size }));
const uncontrolled = ref(props.defaultValue);
const labelId = useId();
const descriptionId = useId();
const errorId = useId();

const current = computed(() => (props.value !== undefined ? props.value : uncontrolled.value));
const parts = computed(() => parseDateTimeValue(current.value));
const minParts = computed(() => parseDateTimeValue(props.min));
const maxParts = computed(() => parseDateTimeValue(props.max));
const resolvedSize = computed(() => defaults.value.size ?? "md");
const describedBy = computed(() =>
  props.error ? errorId : props.description ? descriptionId : undefined,
);

const update = (nextDate: string, nextTime: string) => {
  const next = formatDateTimeValue(nextDate, nextTime);
  if (props.value === undefined) uncontrolled.value = next;
  emit("valueChange", next);
};
</script>

<template>
  <div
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
          :label="`${label} date`"
          :value="(parts.date || undefined) as IsoDate | undefined"
          :min="(minParts.date || undefined) as IsoDate | undefined"
          :max="(maxParts.date || undefined) as IsoDate | undefined"
          :placeholder="placeholder"
          :disabled="disabled"
          @update:value="update($event, parts.time || '09:00')"
        />
      </div>
      <div :class="DATE_TIME_PICKER_PARTS.slot">
        <TimePicker
          :label="`${label} time`"
          :value="(parts.time || undefined) as IsoTime | undefined"
          :min="(minParts.time || undefined) as IsoTime | undefined"
          :max="(maxParts.time || undefined) as IsoTime | undefined"
          :step="step"
          :locale="use24Hour ? 'en-GB' : undefined"
          :disabled="disabled"
          @update:value="update(parts.date || '2026-01-01', $event)"
        />
      </div>
    </div>
    <p v-if="description && !error" :id="descriptionId" :class="DATE_TIME_PICKER_PARTS.description">
      {{ description }}
    </p>
    <p v-if="error" :id="errorId" role="alert" :class="DATE_TIME_PICKER_PARTS.error">
      {{ error }}
    </p>
  </div>
</template>
