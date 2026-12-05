<script setup lang="ts">
import {
  pinInputKeyDown,
  pinInputMachineProps,
  pinSlots,
  restoreInvalidPinCharacter,
  type PinInputBaseProps,
} from "@acme/ui-core";
import * as pinInput from "@zag-js/pin-input";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/vue";
import { computed, shallowRef, useId, useTemplateRef } from "vue";
import { useControllable, useFormReset } from "./controlled.ts";
import { useLabels } from "./labels.ts";
export type PinInputProps = PinInputBaseProps;
const props = withDefaults(defineProps<PinInputProps>(), { otp: true });
const emit = defineEmits<{ "update:value": [value: string]; complete: [value: string] }>();
const draft = shallowRef(pinSlots(props.defaultValue ?? "", props.length ?? 6));
const state = useControllable<string>(
  "value",
  () => props.value ?? "",
  () => props.defaultValue ?? "",
  (next) => emit("update:value", next),
);
const root = useTemplateRef<HTMLDivElement>("root");
useFormReset(
  () => root.value,
  state.controlled,
  () => {
    state.reset();
    draft.value = pinSlots(props.defaultValue ?? "", props.length ?? 6);
  },
);
const id = useId();
const labels = useLabels();
const service = useMachine(
  pinInput.machine,
  computed(() => ({
    ...pinInputMachineProps(props, labels.value),
    id,
    value: pinSlots(state.value.value, props.length ?? 6, draft.value),
    onValueChange: (details: pinInput.ValueChangeDetails) => {
      draft.value = details.value;
      state.set(details.valueAsString);
      if (details.value.length === (props.length ?? 6) && details.value.every(Boolean))
        emit("complete", details.valueAsString);
    },
  })),
);
const api = computed(() => pinInput.connect(service, normalizeProps));
const help = computed(() => props.error ?? props.description);
</script>
<template>
  <div v-bind="api.getRootProps()" ref="root" class="acme-pin-input">
    <label v-bind="api.getLabelProps()" class="acme-pin-input__label">{{ label }}</label>
    <div v-bind="api.getControlProps()" class="acme-pin-input__control">
      <input
        v-for="index in api.items"
        :key="index"
        v-bind="
          mergeProps(api.getInputProps({ index }), {
            onInput: (event: Event) =>
              restoreInvalidPinCharacter(event, index, api.value, props.type),
            onKeydown: (event: KeyboardEvent) =>
              pinInputKeyDown(event, index, api.value, api.setValueAtIndex),
          })
        "
        :aria-describedby="help ? `${id}-help` : undefined"
        class="acme-pin-input__input"
      />
    </div>
    <input v-bind="api.getHiddenInputProps()" />
    <div aria-live="polite">
      <span
        v-if="help"
        :id="`${id}-help`"
        :class="error !== undefined ? 'acme-pin-input__error' : 'acme-pin-input__description'"
        >{{ help }}</span
      >
    </div>
  </div>
</template>
