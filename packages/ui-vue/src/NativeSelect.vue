<script setup lang="ts">
import { chevronDown } from "@acme/tokens/icons";
import { NATIVE_SELECT_PARTS, type NativeSelectBaseProps, rootPart } from "@acme/ui-core";
import { computed, ref, useId } from "vue";
import { useDefaults } from "./defaults.ts";
import Icon from "./Icon.vue";

export type { NativeSelectOption, NativeSelectSize } from "@acme/ui-core";
export type NativeSelectProps = NativeSelectBaseProps;

const props = withDefaults(defineProps<NativeSelectProps>(), {
  value: undefined,
  placeholder: undefined,
  size: undefined,
  disabled: false,
  error: undefined,
});
const emit = defineEmits<{
  "update:value": [value: string];
}>();

const defaults = useDefaults("NativeSelect", () => ({ size: props.size }));
const selectId = useId();
const errorId = `${selectId}-error`;
const internal = ref(props.placeholder ? "" : (props.options[0]?.value ?? ""));
const resolvedSize = computed(() => defaults.value.size ?? "md");
const resolvedValue = computed(() => (props.value !== undefined ? props.value : internal.value));

const onSelectChange = (event: Event) => {
  const next = (event.target as HTMLSelectElement).value;
  if (props.value === undefined) internal.value = next;
  emit("update:value", next);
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
        :class="NATIVE_SELECT_PARTS.select"
        :value="resolvedValue"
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
