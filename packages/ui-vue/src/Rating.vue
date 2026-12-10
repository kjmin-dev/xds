<script setup lang="ts">
import { star } from "@acme/tokens/icons";
import {
  type RatingBaseProps,
  ratingAtClick,
  ratingAtPointer,
  ratingFocusIndex,
  ratingItems,
  ratingKeyNext,
  ratingMax,
  ratingStarState,
  ratingValue,
} from "@acme/ui-core";
import { computed, ref, useId, useTemplateRef } from "vue";
import { useControllable, useFormReset } from "./controlled.ts";
import { useDefaults } from "./defaults.ts";
import Icon from "./Icon.vue";

export type { RatingSize } from "@acme/ui-core";
export type RatingProps = RatingBaseProps;

const props = defineProps<RatingProps>();
const emit = defineEmits<{ "update:value": [value: number] }>();
const labelId = useId();
const defaults = useDefaults("Rating", () => ({ size: props.size }), { size: "md" });
const max = computed(() => ratingMax(props.max));
const half = computed(() => props.allowHalf ?? false);
const readOnly = computed(() => props.readOnly ?? false);
const disabled = computed(() => props.disabled ?? false);

const {
  value: rawValue,
  controlled,
  set: setValue,
  reset,
} = useControllable<number>(
  "value",
  () => ratingValue(props.value, max.value, half.value),
  () => ratingValue(props.defaultValue, max.value, half.value),
  (next) => emit("update:value", next),
);

const root = useTemplateRef<HTMLDivElement>("root");
const control = useTemplateRef<HTMLDivElement>("control");
useFormReset(() => root.value, controlled, reset);

const value = computed(() => ratingValue(rawValue.value, max.value, half.value));
const hovered = ref<number | null>(null);
const items = computed(() => ratingItems(max.value));

const starState = (index: number) =>
  ratingStarState(index, value.value, hovered.value, max.value, {
    readOnly: readOnly.value,
    disabled: disabled.value,
  });

const onPointerMove = (event: PointerEvent, index: number) => {
  if (!readOnly.value && !disabled.value) {
    hovered.value = ratingAtPointer(event, index, half.value);
  }
};

const onClick = (event: MouseEvent, index: number) => {
  if (!readOnly.value && !disabled.value) {
    setValue(ratingAtClick(event, index, half.value));
  }
};

const onKeyDown = (event: KeyboardEvent) => {
  if (readOnly.value || disabled.value || event.altKey || event.ctrlKey || event.metaKey) return;
  const rtl = control.value !== null && getComputedStyle(control.value).direction === "rtl";
  const next = ratingKeyNext(value.value, event.key, max.value, half.value, rtl);
  if (next === undefined) return;
  event.preventDefault();
  setValue(next);
  const target =
    control.value?.querySelectorAll<HTMLButtonElement>(".acme-rating__item")[
      ratingFocusIndex(next, max.value) - 1
    ];
  target?.focus();
};
</script>

<template>
  <div ref="root" class="acme-rating">
    <label :id="labelId">{{ label }}</label>
    <div
      ref="control"
      role="radiogroup"
      :aria-labelledby="labelId"
      :aria-readonly="readOnly ? 'true' : undefined"
      :aria-disabled="disabled ? 'true' : undefined"
      class="acme-rating__control"
      @pointerleave="hovered = null"
    >
      <button
        v-for="index in items"
        :key="index"
        type="button"
        role="radio"
        :aria-checked="starState(index).checked"
        :aria-label="starState(index).label"
        :disabled="disabled"
        :tabindex="starState(index).tabIndex"
        :data-highlighted="starState(index).highlighted ? '' : undefined"
        :data-half="starState(index).half ? '' : undefined"
        :data-disabled="disabled ? '' : undefined"
        :data-readonly="readOnly ? '' : undefined"
        class="acme-rating__item"
        @pointermove="onPointerMove($event, index)"
        @click="onClick($event, index)"
        @keydown="onKeyDown"
      >
        <Icon :icon="star" :size="defaults.size" /><span class="acme-rating__fill"
          ><Icon :icon="star" :size="defaults.size" filled
        /></span>
      </button>
    </div>
    <input v-if="name" type="hidden" :name="name" :value="String(value)" :disabled="disabled" />
  </div>
</template>
