<script setup lang="ts">
// Turns a setting on or off, and takes effect at once. For a choice that is applied later,
// with a form, use a Checkbox.
//
// It is a native checkbox with the switch role, so the keyboard, forms and screen readers
// treat it as one. The input is hidden and the track is drawn beside it.
import {
  classes,
  rootPart,
  type SwitchBaseProps,
  switchClass,
  switchLabelClass,
  switchThumbClass,
  switchTrackClass,
} from "@acme/ui-core";
import { useTemplateRef } from "vue";
import {
  focusable,
  formDefault,
  keepChecked,
  useControllable,
  useFormReset,
} from "./controlled.ts";

// `aria-label` is declared as `ariaLabel`: Vue keeps a prop under its camelized name, and a
// template still writes `aria-label`.
export type SwitchProps = Omit<SwitchBaseProps, "aria-label"> & { ariaLabel?: string };

// `v-model:checked`, written out rather than with defineModel: see useControllable.
const {
  checked: given,
  defaultChecked = false,
  label,
  ariaLabel,
  name,
  disabled = false,
} = defineProps<SwitchProps>();
const emit = defineEmits<{
  "update:checked": [checked: boolean];
  // On the native checkbox: the label, the root, never takes the focus.
  focus: [event: FocusEvent];
  blur: [event: FocusEvent];
}>();

const input = useTemplateRef<HTMLInputElement>("input");
const {
  value: checked,
  set,
  controlled,
  reset,
} = useControllable(
  "checked",
  () => given,
  () => defaultChecked,
  (next) => emit("update:checked", next),
);
useFormReset(() => input.value, controlled, reset);
defineExpose(focusable(() => input.value));

function change(event: Event) {
  const element = event.currentTarget as HTMLInputElement;
  set(element.checked);
  keepChecked(element, () => checked.value);
}
</script>

<template>
  <label :class="classes(rootPart('Switch'), switchClass)">
    <input
      ref="input"
      type="checkbox"
      role="switch"
      :aria-checked="checked ? 'true' : 'false'"
      :aria-label="ariaLabel"
      class="peer sr-only"
      :checked="checked"
      v-bind="formDefault({ defaultChecked: checked })"
      :name="name"
      :disabled="disabled"
      @change="change"
      @focus="emit('focus', $event)"
      @blur="emit('blur', $event)"
    />
    <span :class="switchTrackClass"><span :class="switchThumbClass" /></span>
    <span v-if="label" :class="switchLabelClass">{{ label }}</span>
  </label>
</template>
