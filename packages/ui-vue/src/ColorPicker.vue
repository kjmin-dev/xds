<script setup lang="ts">
import {
  type ColorPickerBaseProps,
  colorPickerOptions,
  commitHex,
  pickerHex,
  pickerSwatches,
} from "@acme/ui-core";
import * as picker from "@zag-js/color-picker";
import { normalizeProps, useMachine } from "@zag-js/vue";
import { shallowRef, computed, useId, getCurrentInstance } from "vue";
import { useLabels } from "./labels.ts";
import Portal from "./Portal.vue";
export type ColorPickerProps = ColorPickerBaseProps;
const props = defineProps<ColorPickerProps>();
const emit = defineEmits<{ "update:value": [value: string]; commit: [value: string] }>();
const id = useId();
const instance = getCurrentInstance();
const labels = useLabels();
const draft = shallowRef<picker.Color>();
const service = useMachine(
  picker.machine,
  computed(() => ({
    id,
    ...colorPickerOptions(props, draft.value, instance?.vnode.props ?? {}),
    onValueChange: (d: picker.ValueChangeDetails) => {
      draft.value = d.value;
      emit("update:value", pickerHex(d.value));
    },
    onValueChangeEnd: (d: picker.ValueChangeDetails) => emit("commit", pickerHex(d.value)),
  })),
);
const api = computed(() => picker.connect(service, normalizeProps));
const hex = computed(() => pickerHex(api.value.value));
function blur(e: FocusEvent) {
  commitHex(
    e.currentTarget as HTMLInputElement,
    hex.value,
    (v) => api.value.setValue(v),
    (v) => emit("commit", v),
  );
}
</script>
<template>
  <div v-bind="api.getRootProps()" class="acme-color-picker">
    <label v-bind="api.getLabelProps()">{{ label }}</label>
    <div v-bind="api.getControlProps()">
      <button
        v-bind="api.getTriggerProps()"
        type="button"
        class="acme-color-picker__trigger"
        :aria-describedby="error || description ? id + '-note' : undefined"
      >
        <span class="acme-color-picker__sample" :style="{ background: hex }" />{{ hex }}
      </button>
    </div>
    <span
      v-if="error || description"
      :id="id + '-note'"
      :data-invalid="error ? '' : undefined"
      class="acme-color-picker__note"
      >{{ error ?? description }}</span
    ><input v-bind="api.getHiddenInputProps()" aria-hidden="true" /><input
      type="hidden"
      :name="name"
      :value="hex"
      :disabled="disabled"
    />
    <Portal v-if="api.open"
      ><div v-bind="api.getPositionerProps()" class="acme-color-picker__positioner">
        <div v-bind="api.getContentProps()" :aria-label="label" class="acme-color-picker__surface">
          <div v-bind="api.getAreaProps()" class="acme-color-picker__area">
            <div v-bind="api.getAreaBackgroundProps()" class="acme-color-picker__gradient" />
            <div
              v-bind="api.getAreaThumbProps()"
              :aria-label="labels.colorArea"
              class="acme-color-picker__thumb"
            />
          </div>
          <div
            v-bind="api.getChannelSliderProps({ channel: 'hue' })"
            class="acme-color-picker__hue"
          >
            <div
              v-bind="api.getChannelSliderTrackProps({ channel: 'hue' })"
              class="acme-color-picker__track"
            />
            <div
              v-bind="api.getChannelSliderThumbProps({ channel: 'hue' })"
              :aria-label="labels.hue"
              class="acme-color-picker__thumb"
            />
          </div>
          <div v-bind="api.getSwatchGroupProps()" class="acme-color-picker__swatches">
            <button
              v-for="value in pickerSwatches(swatches)"
              :key="value"
              v-bind="api.getSwatchTriggerProps({ value })"
              type="button"
              :aria-label="value"
              class="acme-color-picker__swatch"
            />
          </div>
          <label class="acme-color-picker__field"
            >{{ labels.hexColor
            }}<input
              v-bind="{
                ...api.getChannelInputProps({ channel: 'hex' }),
                onBlur: blur,
                onKeydown: (e: KeyboardEvent) => {
                  if (e.key === 'Enter' && !e.isComposing) {
                    e.preventDefault();
                    (e.currentTarget as HTMLInputElement).blur();
                  }
                },
              }"
              :aria-label="labels.hexColor"
              type="text"
          /></label>
        </div></div
    ></Portal>
  </div>
</template>
