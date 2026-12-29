<script setup lang="ts">
// Picks a number in a range—or with `range`, lower and upper bounds with two thumbs—by dragging,
// pressing the track, or using the arrow keys. The values snap to `step`.
//
// Each thumb is a slider with its value, minimum and maximum, and each arrow key moves it one
// step.
import {
  createSliderEnd,
  focusRangeThumbOnPress,
  focusThumbOnPress,
  normalizeSliderRange,
  onSliderFormReset,
  type SliderBaseProps,
  sliderArrowValue,
  sliderPageSize,
  sliderRangeValueText,
  sliderThumbLabel,
  sliderValueText,
  syncSliderInputs,
} from "@acme/ui-core";
import * as slider from "@zag-js/slider";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/vue";
import { computed, onBeforeUnmount, onMounted, useId, useTemplateRef } from "vue";
import { useControllable } from "./controlled.ts";
import { useDirection } from "./direction.ts";
import { useLabels } from "./labels.ts";

export type SliderProps = SliderBaseProps;

// `v-model:value` and `v-model:values`, written out rather than with defineModel: see
// useControllable.
const {
  value: given,
  defaultValue,
  range = false,
  values: givenValues,
  defaultValues,
  label,
  min = 0,
  max = 100,
  step = 1,
  disabled = false,
  showValue = false,
  name,
  locale,
} = defineProps<SliderProps>();
const emit = defineEmits<{
  "update:value": [value: number];
  "update:values": [values: [number, number]];
  valuesChange: [values: [number, number]];
  /** The value once the person is done with a change: as a press ends, and after a key. */
  changeEnd: [value: number];
  /** The same for the bounds of a slider with `range`. */
  valuesChangeEnd: [values: [number, number]];
}>();
const labels = useLabels();
const {
  value: current,
  controlled: singleControlled,
  set: setValue,
  reset: resetSingle,
} = useControllable(
  "value",
  () => given,
  () => defaultValue ?? min,
  (next) => emit("update:value", next),
);
const {
  value: currentRange,
  controlled: rangeControlled,
  set: setRange,
  reset: resetRange,
} = useControllable<readonly [number, number]>(
  "values",
  () => givenValues ?? [min, max],
  () => defaultValues ?? [min, max],
  (next) => {
    emit("update:values", [next[0], next[1]]);
    emit("valuesChange", [next[0], next[1]]);
  },
);
// Given as `undefined`, the value holds the thumb at `min`.
const value = computed(() => current.value ?? min);
const bounds = computed(() => normalizeSliderRange(currentRange.value, min, max));
const end = createSliderEnd<number>();
const rangeEnd = createSliderEnd<[number, number]>();
let resetting = false;
let stopReset: (() => void) | undefined;
onMounted(() => {
  stopReset = onSliderFormReset(root.value, {
    controlled: () => (range ? rangeControlled() : singleControlled()),
    onResetting: (next) => {
      resetting = next;
    },
    reset: () => (range ? resetRange() : resetSingle()),
    sync: () => syncSliderInputs(root.value, range ? bounds.value : [value.value]),
  });
});
onBeforeUnmount(() => stopReset?.());
const id = useId();
const pageSize = computed(() => sliderPageSize({ min, max, step }));
const root = useTemplateRef<HTMLDivElement>("root");
const direction = useDirection(root);
const service = useMachine(
  slider.machine,
  computed(() => ({
    dir: direction.value,
    id,
    name,
    value: range ? [bounds.value[0], bounds.value[1]] : [value.value],
    onValueChange: (details: slider.ValueChangeDetails) => {
      if (resetting) return;
      if (range) {
        const next = normalizeSliderRange(
          [details.value[0] ?? min, details.value[1] ?? max],
          min,
          max,
        );
        setRange(next);
        rangeEnd.change(next);
        return;
      }
      const next = details.value[0] ?? min;
      setValue(next);
      end.change(next);
    },
    onValueChangeEnd: () => {
      if (range) rangeEnd.end((values) => emit("valuesChangeEnd", values));
      else end.end((next) => emit("changeEnd", next));
    },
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
const thumb0Element = useTemplateRef<HTMLDivElement>("thumb0");
const thumb1Element = useTemplateRef<HTMLDivElement>("thumb1");
function makeThumbProps(index: 0 | 1) {
  const raw = api.value.getThumbProps({ index });
  const keydown = {
    // Up and Down move a horizontal slider too, as they move a native range input.
    onKeydown: (event: KeyboardEvent) => {
      if (disabled) return;
      const lo = range && index === 1 ? (api.value.value[0] ?? min) : min;
      const hi = range && index === 0 ? (api.value.value[1] ?? max) : max;
      const next = sliderArrowValue(event, {
        value: api.value.value[index] ?? (index === 0 ? min : max),
        min: lo,
        max: hi,
        step,
        pageSize: pageSize.value,
      });
      if (next !== undefined) {
        event.preventDefault();
        api.value.setThumbValue(index, next);
      }
    },
  };
  if (!range) return mergeProps(raw, keydown);
  // Zag sets `aria-labelledby` pointing at the group label, which overrides `aria-label` in the
  // accessibility tree unless removed.
  const { "aria-labelledby": _labelledBy, ...rest } = raw;
  return mergeProps(rest, keydown, {
    "aria-label": sliderThumbLabel(label, index, labels.value),
  });
}
const thumb0 = computed(() => makeThumbProps(0));
const thumb1 = computed(() => (range ? makeThumbProps(1) : undefined));
const control = computed(() =>
  mergeProps(api.value.getControlProps(), {
    // No focus ring after a press. This handler runs before Zag's.
    onPointerdown: (event: PointerEvent) => {
      if (disabled) return;
      if (!range) {
        focusThumbOnPress(event, thumb0Element.value ?? undefined);
        return;
      }
      focusRangeThumbOnPress(event, thumb0Element.value, thumb1Element.value);
    },
  }),
);
const shownText = computed(() =>
  range
    ? sliderRangeValueText(
        [api.value.value[0] ?? bounds.value[0], api.value.value[1] ?? bounds.value[1]],
        locale,
      )
    : sliderValueText(api.value.value[0] ?? value.value, locale),
);
</script>

<template>
  <!-- A group named by the label, around the label, the value and the slider. Not a fieldset:
       that is for a set of fields, and this is one slider and its label. -->
  <div
    ref="root"
    v-bind="api.getRootProps()"
    :data-range="range ? '' : undefined"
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
      {{ shownText }}
    </output>
    <div v-bind="control" class="acme-slider__control">
      <div v-bind="api.getTrackProps()" class="acme-slider__track">
        <div v-bind="api.getRangeProps()" class="acme-slider__range" />
      </div>
      <div v-bind="thumb0" ref="thumb0" class="acme-slider__thumb">
        <input v-bind="api.getHiddenInputProps({ index: 0, name })" />
      </div>
      <div v-if="range && thumb1" v-bind="thumb1" ref="thumb1" class="acme-slider__thumb">
        <input v-bind="api.getHiddenInputProps({ index: 1, name })" />
      </div>
    </div>
  </div>
</template>
