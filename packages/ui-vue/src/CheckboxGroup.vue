<script setup lang="ts" generic="Value extends string = string">
import {
  checkboxGroupDescription,
  checkboxGroupValues,
  type CheckboxGroupBaseProps,
} from "@acme/ui-core";
import { useId, useTemplateRef } from "vue";
import { useControllable, useFormReset, keepChecked, formDefault } from "./controlled.ts";
export type { CheckboxOption } from "@acme/ui-core";
export type CheckboxGroupProps<Value extends string = string> = CheckboxGroupBaseProps<Value>;
const props = defineProps<CheckboxGroupProps<Value>>();
const emit = defineEmits<{ "update:values": [values: Value[]]; valuesChange: [values: Value[]] }>();
const {
  value: values,
  controlled,
  set,
  reset,
} = useControllable<readonly Value[]>(
  "values",
  () => props.values ?? [],
  () => props.defaultValues ?? [],
  (next) => {
    emit("update:values", [...next]);
    emit("valuesChange", [...next]);
  },
);
const root = useTemplateRef<HTMLFieldSetElement>("root");
useFormReset(() => root.value, controlled, reset);
const id = useId();
function change(event: Event, value: Value) {
  const input = event.target as HTMLInputElement;
  set(checkboxGroupValues(props.options, values.value, value, input.checked));
  keepChecked(input, () => values.value.includes(value));
}
</script>
<template>
  <fieldset
    ref="root"
    :disabled="disabled"
    :aria-describedby="(error ?? description) ? `${id}-help` : undefined"
    class="acme-checkbox-group"
  >
    <legend class="acme-checkbox-group__label">{{ label }}</legend>
    <div class="acme-checkbox-group__options">
      <label
        v-for="(option, index) in options"
        :key="option.value"
        class="acme-checkbox-group__option"
      >
        <input
          type="checkbox"
          class="acme-checkbox-group__input"
          :name="name"
          :value="option.value"
          :checked="values.includes(option.value)"
          v-bind="formDefault({ defaultChecked: values.includes(option.value) })"
          :disabled="disabled || option.disabled"
          :aria-labelledby="`${id}-${index}`"
          :aria-describedby="
            checkboxGroupDescription(id, index, option.description, error ?? description)
          "
          :aria-invalid="error !== undefined || undefined"
          @change="change($event, option.value)"
        /><span class="acme-checkbox-group__box" aria-hidden="true"
          ><svg viewBox="0 0 16 16" fill="none">
            <path
              d="m3.5 8.5 3 3 6-7"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            /></svg
        ></span>
        <span
          ><span :id="`${id}-${index}`">{{ option.label }}</span
          ><span
            v-if="option.description"
            :id="`${id}-${index}-description`"
            class="acme-checkbox-group__description"
            >{{ option.description }}</span
          ></span
        >
      </label>
    </div>
    <div aria-live="polite">
      <span
        v-if="error ?? description"
        :id="`${id}-help`"
        :class="
          error !== undefined ? 'acme-checkbox-group__error' : 'acme-checkbox-group__description'
        "
        >{{ error ?? description }}</span
      >
    </div>
  </fieldset>
</template>
