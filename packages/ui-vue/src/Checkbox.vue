<script setup lang="ts">
// A choice that is applied later, with the form it belongs to. A native checkbox: the input is
// hidden and the box is drawn beside it. Without `checked` it keeps its own state, from
// `defaultChecked`. With `indeterminate` it shows a dash and is reported as mixed.
import {
  type CheckboxBaseProps,
  checkboxBoxClass,
  checkboxClass,
  checkboxLabelClass,
  checkboxMark,
  checkboxMarkClass,
  classes,
  rootPart,
} from "@acme/ui-core";
import { useTemplateRef, watchEffect } from "vue";
import {
  focusable,
  formDefault,
  keepChecked,
  useControllable,
  useFormReset,
} from "./controlled.ts";

// `aria-label` is declared as `ariaLabel`: Vue keeps a prop under its camelized name, and a
// template still writes `aria-label`.
export type CheckboxProps = Omit<CheckboxBaseProps, "aria-label"> & { ariaLabel?: string };

// `v-model:checked`, written out rather than with defineModel: see useControllable.
const {
  checked: given,
  defaultChecked = false,
  indeterminate = false,
  label,
  ariaLabel,
  name,
  disabled = false,
} = defineProps<CheckboxProps>();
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
// A property of the native input, with no attribute: it is what reports the box as mixed.
watchEffect(() => {
  if (input.value) input.value.indeterminate = indeterminate;
});

function change(event: Event) {
  const element = event.currentTarget as HTMLInputElement;
  // A press clears it on the input; it stays until the app clears it.
  element.indeterminate = indeterminate;
  set(element.checked);
  keepChecked(element, () => checked.value);
}
</script>

<template>
  <label :class="classes(rootPart('Checkbox'), checkboxClass)">
    <input
      ref="input"
      type="checkbox"
      :aria-label="ariaLabel"
      class="peer sr-only"
      :checked="checked"
      v-bind="formDefault({ defaultChecked: checked })"
      :disabled="disabled"
      :name="name || undefined"
      @change="change"
      @focus="emit('focus', $event)"
      @blur="emit('blur', $event)"
    />
    <span :class="checkboxBoxClass">
      <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" :class="checkboxMarkClass">
        <path
          :d="checkboxMark(indeterminate)"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </span>
    <span v-if="label" :class="checkboxLabelClass">{{ label }}</span>
  </label>
</template>
