<script setup lang="ts">
// A labelled native `<select>`: the browser and the system draw its list. Without `value` it keeps
// its own, from its placeholder or its first option.
import { chevronDown } from "@acme/tokens/icons";
import {
  NATIVE_SELECT_PARTS,
  type NativeSelectBaseProps,
  nativeSelectDefault,
  onFormReset,
  rootPart,
} from "@acme/ui-core";
import { computed, onBeforeUnmount, onMounted, useId, useTemplateRef } from "vue";
import { keepValue, useControllable } from "./controlled.ts";
import { useDefaults } from "./defaults.ts";
import Icon from "./Icon.vue";

export type { NativeSelectOption, NativeSelectSize } from "@acme/ui-core";
export type NativeSelectProps = NativeSelectBaseProps;

const props = withDefaults(defineProps<NativeSelectProps>(), {
  value: undefined,
  placeholder: undefined,
  size: undefined,
  name: undefined,
  disabled: false,
  error: undefined,
});
const emit = defineEmits<{
  "update:value": [value: string];
}>();

const defaults = useDefaults("NativeSelect", () => ({ size: props.size }));
const selectId = useId();
const errorId = `${selectId}-error`;
const select = useTemplateRef<HTMLSelectElement>("select");
const initial = () => nativeSelectDefault(props.options, props.placeholder);
const { value, set, reset } = useControllable(
  "value",
  () => props.value ?? initial(),
  initial,
  (next) => emit("update:value", next),
);
// Its form puts a select back to the browser's own default, not to what is shown here.
let stop: (() => void) | undefined;
onMounted(() => {
  stop = onFormReset(select.value, () => {
    reset();
    if (select.value) keepValue(select.value, () => value.value);
  });
});
onBeforeUnmount(() => stop?.());
const resolvedSize = computed(() => defaults.value.size ?? "md");

const onSelectChange = (event: Event) => {
  const element = event.target as HTMLSelectElement;
  set(element.value);
  keepValue(element, () => value.value);
};
</script>

<template>
  <div
    :class="rootPart('NativeSelect')"
    :data-size="resolvedSize"
    :data-invalid="error ? 'true' : undefined"
  >
    <label :for="selectId" :class="NATIVE_SELECT_PARTS.label">{{ label }}</label>
    <div :class="NATIVE_SELECT_PARTS.control">
      <select
        :id="selectId"
        ref="select"
        :class="NATIVE_SELECT_PARTS.select"
        :value="value"
        :name="name"
        :disabled="disabled"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error ? errorId : undefined"
        @change="onSelectChange"
      >
        <option v-if="placeholder" value="" disabled>{{ placeholder }}</option>
        <option v-for="opt in options" :key="opt.value" :value="opt.value" :disabled="opt.disabled">
          {{ opt.label }}
        </option>
      </select>
      <span :class="NATIVE_SELECT_PARTS.chevron" aria-hidden="true">
        <Icon :icon="chevronDown" size="sm" />
      </span>
    </div>
    <p v-if="error" :id="errorId" role="alert" :class="NATIVE_SELECT_PARTS.error">{{ error }}</p>
  </div>
</template>
