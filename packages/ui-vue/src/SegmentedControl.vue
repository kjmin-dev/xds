<script setup lang="ts" generic="Value extends string">
// A choice between a few views or modes, all visible at once. The selected segment is outlined
// as well as filled, so the choice does not depend on telling two greys apart.
//
// It is a group of native radio buttons, so the arrow keys move between segments.
import {
  classes,
  rootPart,
  type SegmentedControlBaseProps,
  segmentedControlClass,
  segmentedControlOptionClass,
  segmentedControlSegmentClass,
} from "@acme/ui-core";
import { useId, useTemplateRef } from "vue";
import { formDefault, keepChecked, useControllable } from "./controlled.ts";

// `aria-label` is declared as `ariaLabel`: Vue keeps a prop under its camelized name, and a
// template still writes `aria-label`.
export type SegmentedControlProps<Value extends string> = Omit<
  SegmentedControlBaseProps<Value>,
  "aria-label"
> & { ariaLabel: string };

// `v-model:value`, written out rather than with defineModel: see useControllable.
const {
  value: given,
  defaultValue,
  options,
  ariaLabel,
  fullWidth = false,
} = defineProps<SegmentedControlProps<Value>>();
const emit = defineEmits<{ "update:value": [value: Value] }>();
const { value, set } = useControllable(
  "value",
  () => given,
  // Without a default, the first segment: one segment is always chosen.
  () => defaultValue ?? (options[0]?.value as Value),
  (next) => emit("update:value", next),
);

const name = useId();
const group = useTemplateRef("group");

function choose(option: Value) {
  set(option);
  // The browser moved the dot already; where the owner kept the old value, it goes back, on
  // every radio of the group.
  for (const input of group.value?.querySelectorAll("input") ?? []) {
    keepChecked(input, () => input.value === value.value);
  }
}
</script>

<template>
  <div
    ref="group"
    :aria-label="ariaLabel"
    aria-orientation="horizontal"
    role="radiogroup"
    :class="classes(rootPart('SegmentedControl'), segmentedControlClass(fullWidth))"
  >
    <label
      v-for="option in options"
      :key="option.value"
      :class="segmentedControlOptionClass(fullWidth)"
    >
      <input
        type="radio"
        :name="name"
        form=""
        :value="option.value"
        class="peer sr-only"
        :checked="option.value === value"
        v-bind="formDefault({ defaultChecked: option.value === value })"
        @change="choose(option.value)"
      />
      <span :class="segmentedControlSegmentClass">{{ option.label }}</span>
    </label>
  </div>
</template>
