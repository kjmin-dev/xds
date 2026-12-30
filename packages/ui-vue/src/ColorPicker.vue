<script setup lang="ts">
import {
  type ColorPickerBaseProps,
  colorPickerEdits,
  colorPickerOptions,
  pickerHex,
  pickerSwatches,
} from "@acme/ui-core";
import * as picker from "@zag-js/color-picker";
import { normalizeProps, useMachine } from "@zag-js/vue";
import { shallowRef, computed, useId, useTemplateRef, getCurrentInstance, watch } from "vue";
import { useDirection } from "./direction.ts";
import { useLabels } from "./labels.ts";
import Portal from "./Portal.vue";
export type ColorPickerProps = ColorPickerBaseProps;
const props = defineProps<ColorPickerProps>();
const emit = defineEmits<{ "update:value": [value: string]; commit: [value: string] }>();
const id = useId();
const instance = getCurrentInstance();
const labels = useLabels();
const draft = shallowRef<picker.Color>();
const field = useTemplateRef<HTMLInputElement>("field");
const edits = colorPickerEdits();
const root = useTemplateRef<HTMLDivElement>("root");
const direction = useDirection(root);
const service = useMachine(
  picker.machine,
  computed(() => ({
    id,
    ...colorPickerOptions(props, draft.value, instance?.vnode.props ?? {}),
    dir: direction.value,
    ...edits.events({
      change: (value, hex) => {
        draft.value = value;
        emit("update:value", hex);
      },
      commit: (hex) => emit("commit", hex),
    }),
  })),
);
const api = computed(() => picker.connect(service, normalizeProps));
const hex = computed(() => pickerHex(api.value.value));
// `draft` changes with each color the picker asks for, taken or not.
watch([hex, draft], ([value]) => edits.show(value), { immediate: true });
watch(field, (input, _, onCleanup) => {
  if (input) onCleanup(edits.field(input, (value) => api.value.setValue(value)));
});
</script>
<template>
  <div ref="root" v-bind="api.getRootProps()" class="acme-color-picker">
    <label v-bind="api.getLabelProps()">{{ label }}</label>
    <div v-bind="api.getControlProps()">
      <button
        v-bind="api.getTriggerProps()"
        type="button"
        class="acme-color-picker__trigger"
        :aria-label="undefined"
        :aria-labelledby="id + '-value ' + api.getLabelProps().id"
        :aria-describedby="error || description ? id + '-note' : undefined"
      >
        <span class="acme-color-picker__sample" :style="{ background: hex }" /><span
          :id="id + '-value'"
          >{{ hex }}</span
        >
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
              :aria-roledescription="undefined"
              :aria-valuetext="hex"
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
            <!-- Zag adds the color's name to the value, in English. -->
            <div
              v-bind="api.getChannelSliderThumbProps({ channel: 'hue' })"
              :aria-label="labels.hue"
              :aria-valuetext="api.getChannelValueText('hue')"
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
              ref="field"
              :aria-label="labels.hexColor"
              :aria-invalid="error ? true : undefined"
              type="text"
              spellcheck="false"
              autocomplete="off"
          /></label>
        </div></div
    ></Portal>
  </div>
</template>
