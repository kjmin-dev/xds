<script setup lang="ts">
// Picks a number in a range by dragging the thumb, or by pressing the track where it should
// go. The values snap to `step`.
//
// It is a slider named by its label with its value, minimum and maximum, and each arrow key
// moves it one step.
import {
  focusThumbOnPress,
  type SliderBaseProps,
  sliderArrowValue,
  sliderPageSize,
  sliderValueText,
} from "@acme/ui-core";
import * as slider from "@zag-js/slider";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/vue";
import { computed, useId, useTemplateRef } from "vue";
import { useControllable } from "./controlled.ts";

export type SliderProps = SliderBaseProps;

// `v-model:value`, written out rather than with defineModel: see useControllable.
const {
  value: given,
  defaultValue,
  label,
  min = 0,
  max = 100,
  step = 1,
  disabled = false,
  showValue = false,
  name,
  locale,
} = defineProps<SliderProps>();
const emit = defineEmits<{ "update:value": [value: number] }>();
const { value, set } = useControllable(
  "value",
  () => given,
  () => defaultValue ?? min,
  (next) => emit("update:value", next),
);

const id = useId();
const pageSize = computed(() => sliderPageSize({ min, max, step }));
const service = useMachine(
  slider.machine,
  computed(() => ({
    id,
    name,
    value: [value.value],
    // One thumb, so one number.
    onValueChange: (details: slider.ValueChangeDetails) => set(details.value[0] ?? min),
    min,
    max,
    step,
    largeStep: pageSize.value,
    disabled,
    // The thumb's center is on the value, at the ends too; the band is inset to make room.
    thumbAlignment: "center" as const,
    getAriaValueText: (details: { value: number }) => sliderValueText(details.value, locale),
  })),
);
const api = computed(() => slider.connect(service, normalizeProps));
const thumbElement = useTemplateRef<HTMLDivElement>("thumb");
const thumb = computed(() =>
  mergeProps(api.value.getThumbProps({ index: 0 }), {
    // Up and Down move a horizontal slider too, as they move a native range input.
    onKeydown: (event: KeyboardEvent) => {
      if (disabled) return;
      const next = sliderArrowValue(event, {
        value: api.value.value[0] ?? min,
        min,
        max,
        step,
        pageSize: pageSize.value,
      });
      if (next !== undefined) {
        event.preventDefault();
        api.value.setThumbValue(0, next);
      }
    },
  }),
);
const control = computed(() =>
  mergeProps(api.value.getControlProps(), {
    // No focus ring after a press. This handler runs before Zag's.
    onPointerdown: (event: PointerEvent) => {
      if (!disabled) focusThumbOnPress(event, thumbElement.value ?? undefined);
    },
  }),
);
</script>

<template>
  <!-- A group named by the label, around the label, the value and the slider. Not a fieldset:
       that is for a set of fields, and this is one slider and its label. -->
  <div
    v-bind="api.getRootProps()"
    role="group"
    :aria-labelledby="api.getLabelProps().id"
    class="acme-slider"
  >
    <!-- Zag's props give it `for`, the hidden input's id. -->
    <label v-bind="api.getLabelProps()" class="acme-slider__label">{{ label }}</label>
    <!-- Read when asked for, not at every step: the slider itself announces its value. -->
    <output
      v-if="showValue"
      v-bind="api.getValueTextProps()"
      aria-live="off"
      class="acme-slider__output"
    >
      {{ sliderValueText(api.value[0] ?? value, locale) }}
    </output>
    <div v-bind="control" class="acme-slider__control">
      <div v-bind="api.getTrackProps()" class="acme-slider__track">
        <div v-bind="api.getRangeProps()" class="acme-slider__range" />
      </div>
      <div v-bind="thumb" ref="thumb" class="acme-slider__thumb">
        <input v-bind="api.getHiddenInputProps({ index: 0 })" />
      </div>
    </div>
  </div>
</template>
