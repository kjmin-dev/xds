<script setup lang="ts">
import { circleX, search } from "@acme/tokens/icons";
// A text field for a query: TextField's box as a pill, with a search icon in front and, while
// there is a value, a control that clears it. Escape clears too. A read-only field has neither.
//
// Use it to filter or search what is on the screen. For a value that is saved with a form,
// use a TextField, which has a visible label.
import { classes, isCompositionKey, rootPart, type SearchFieldBaseProps } from "@acme/ui-core";
import { computed, getCurrentInstance, useTemplateRef } from "vue";
import { focusable, formDefault, keepValue, useControllable, useFormReset } from "./controlled.ts";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";

export type SearchFieldProps = SearchFieldBaseProps;

// `v-model:value`, written out rather than with defineModel: see useControllable.
const {
  value: given,
  defaultValue = "",
  readOnly = false,
  label,
  placeholder,
  name,
  disabled = false,
  clearLabel,
} = defineProps<SearchFieldProps>();
const emit = defineEmits<{
  "update:value": [value: string];
  /** The query, on Enter or on the search key of a software keyboard. */
  submit: [value: string];
  // On the input, which the root holds.
  focus: [event: FocusEvent];
  blur: [event: FocusEvent];
}>();
const labels = useLabels();
const input = useTemplateRef<HTMLInputElement>("input");
const { value, set, controlled, reset } = useControllable(
  "value",
  () => given,
  () => defaultValue,
  (next) => emit("update:value", next),
);
useFormReset(() => input.value, controlled, reset);
defineExpose(focusable(() => input.value));
// Whether there is a query that Escape and the clear control can clear.
const clearable = computed(() => value.value !== "" && !disabled && !readOnly);
const instance = getCurrentInstance();

function edit(event: Event) {
  const field = event.currentTarget as HTMLInputElement;
  set(field.value);
  if (!(event as InputEvent).isComposing) keepValue(field, () => value.value);
}
function settle(event: CompositionEvent) {
  keepValue(event.currentTarget as HTMLInputElement, () => value.value);
}
function key(event: KeyboardEvent) {
  // While a composition is open, Enter and Escape belong to the input method.
  if (isCompositionKey(event)) return;
  if (event.key === "Enter") {
    if (instance?.vnode.props?.onSubmit) event.preventDefault();
    emit("submit", value.value);
  }
  if (event.key === "Escape" && clearable.value) {
    event.stopPropagation();
    set("");
  }
}
function clear() {
  set("");
  // The control is about to disappear, and focus would be lost with it.
  input.value?.focus();
}
</script>

<template>
  <div :class="classes('acme-text-field', rootPart('SearchField'))">
    <div class="acme-text-field__control acme-text-field__control--pill acme-text-field__group">
      <span class="acme-text-field__slot acme-text-field__slot--leading"
        ><Icon :icon="search" size="sm"
      /></span>
      <!-- Escape clears only while there is something to clear; an empty field lets Escape
           through to whatever it sits in, such as a dialog. -->
      <input
        ref="input"
        type="text"
        role="searchbox"
        class="acme-text-field__input"
        :aria-label="label"
        enterkeyhint="search"
        :placeholder="placeholder"
        :value="value"
        v-bind="formDefault({ defaultValue: value })"
        :name="name"
        :disabled="disabled"
        :readonly="readOnly"
        :data-uses-escape="clearable ? '' : undefined"
        @input="edit"
        @compositionend="settle"
        @keydown="key"
        @focus="emit('focus', $event)"
        @blur="emit('blur', $event)"
      />
      <span v-if="clearable" class="acme-text-field__slot acme-text-field__slot--trailing">
        <button
          type="button"
          :aria-label="clearLabel ?? labels.clear"
          class="-me-1 flex size-acme-target-min cursor-pointer items-center justify-center rounded-acme-full hover:text-acme-field-text focus-visible:outline-(length:--acme-focus-width) focus-visible:outline-acme-border-focus focus-visible:outline-solid"
          @click="clear"
        >
          <Icon :icon="circleX" size="sm" />
        </button>
      </span>
    </div>
  </div>
</template>
