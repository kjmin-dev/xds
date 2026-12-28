<script setup lang="ts">
import {
  numberFieldAria,
  numberFieldMachineProps,
  onNumberFieldFormReset,
  syncNumberFieldInputs,
  type NumberFieldBaseProps,
} from "@acme/ui-core";
import * as numberInput from "@zag-js/number-input";
import { normalizeProps, useMachine } from "@zag-js/vue";
import { computed, onBeforeUnmount, onMounted, useId, useTemplateRef } from "vue";
import { useControllable } from "./controlled.ts";
import { useDirection } from "./direction.ts";
import { useLabels } from "./labels.ts";
export type NumberFieldProps = NumberFieldBaseProps;
const props = defineProps<NumberFieldProps & { id?: string }>();
const emit = defineEmits<{
  "update:value": [value: number | null];
  commit: [value: number | null];
}>();
const state = useControllable<number | null>(
  "value",
  () => props.value ?? null,
  () => props.defaultValue ?? null,
  (next) => emit("update:value", next),
);
let resetting = false;
const machineId = useId();
const labels = useLabels();
const root = useTemplateRef<HTMLDivElement>("root");
const direction = useDirection(root);
const service = useMachine(
  numberInput.machine,
  computed(() => ({
    ...numberFieldMachineProps(props, labels.value),
    dir: direction.value,
    id: machineId,
    ids: { root: props.id },
    value: state.value.value,
    onValueChange: (details: numberInput.ValueChangeDetails) => {
      if (!resetting) state.set(details.value);
    },
    onValueCommit: (details: numberInput.ValueChangeDetails) => emit("commit", details.value),
  })),
);
const api = computed(() => numberInput.connect(service, normalizeProps));
let stopReset: (() => void) | undefined;
onMounted(() => {
  stopReset = onNumberFieldFormReset(root.value, {
    controlled: state.controlled,
    onResetting: (next) => {
      resetting = next;
    },
    reset: state.reset,
    sync: () => syncNumberFieldInputs(root.value, api.value.value, api.value.formattedValue),
  });
});
onBeforeUnmount(() => stopReset?.());
const help = computed(() => props.error ?? props.description);
</script>
<template>
  <div v-bind="api.getRootProps()" ref="root" class="acme-number-field">
    <label v-bind="api.getLabelProps()" class="acme-number-field__label">{{ label }}</label>
    <div v-bind="api.getControlProps()" class="acme-number-field__control">
      <button
        type="button"
        v-bind="api.getDecrementTriggerProps()"
        class="acme-number-field__button"
      >
        <span aria-hidden="true">−</span>
      </button>
      <input
        v-bind="{ ...api.getInputProps(), ...numberFieldAria(api.value, props) }"
        :aria-describedby="help ? `${machineId}-help` : undefined"
        class="acme-number-field__input"
      />
      <button
        type="button"
        v-bind="api.getIncrementTriggerProps()"
        class="acme-number-field__button"
      >
        <span aria-hidden="true">+</span>
      </button>
    </div>
    <input v-bind="api.getHiddenInputProps()" />
    <div aria-live="polite">
      <span
        v-if="help"
        :id="`${machineId}-help`"
        :class="error !== undefined ? 'acme-number-field__error' : 'acme-number-field__description'"
        >{{ help }}</span
      >
    </div>
  </div>
</template>
