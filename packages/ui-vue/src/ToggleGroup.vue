<script setup lang="ts" generic="Value extends string = string">
// A group of related toggle buttons with roving keyboard focus, for formatting toolbars and view
// toggles. Supports single (deselectable) and multiple selection, optional icons, and per-item
// disabled states.
import {
  moveRovingFocus,
  TOGGLE_GROUP_PARTS as PARTS,
  type ToggleGroupBaseProps,
  toggleGroupNextValues,
  toggleGroupTabStop,
  toggleGroupValues,
} from "@acme/ui-core";
import { computed, ref, useTemplateRef } from "vue";
import { useControllable, useFormReset } from "./controlled.ts";
import { useDefaults } from "./defaults.ts";
import Icon from "./Icon.vue";

export type { ToggleGroupOption } from "@acme/ui-core";
export type ToggleGroupProps<Value extends string = string> = ToggleGroupBaseProps<Value>;

const props = defineProps<ToggleGroupProps<Value>>();
const emit = defineEmits<{
  "update:values": [values: Value[]];
  valuesChange: [values: Value[]];
}>();
const defaults = useDefaults("ToggleGroup", () => ({ size: props.size }), { size: "md" });
const {
  value: current,
  controlled,
  set: setValues,
  reset,
} = useControllable<readonly Value[]>(
  "values",
  () => props.values ?? [],
  () => props.defaultValues ?? [],
  (next) => {
    emit("update:values", [...next]);
    emit("valuesChange", [...next]);
  },
);
const root = useTemplateRef<HTMLDivElement>("root");
useFormReset(() => root.value, controlled, reset);

const active = computed(() =>
  toggleGroupValues(props.options, current.value, props.multiple ?? false),
);
const focused = ref<Value | undefined>(undefined);
const tabStop = computed(() =>
  toggleGroupTabStop(
    props.options,
    active.value,
    focused.value as Value | undefined,
    props.disabled ?? false,
  ),
);
const iconSize = computed(() => (defaults.value.size === "sm" ? "sm" : "md"));

const isItemDisabled = (optionDisabled?: boolean) => Boolean(props.disabled || optionDisabled);
const onItemFocus = (value: Value, optionDisabled?: boolean) => {
  if (!isItemDisabled(optionDisabled)) focused.value = value;
};
const onItemClick = (value: Value, optionDisabled?: boolean) => {
  if (!isItemDisabled(optionDisabled)) {
    setValues(toggleGroupNextValues(props.options, active.value, value, props.multiple ?? false));
  }
};
const onItemKeyDown = (event: KeyboardEvent, optionDisabled?: boolean) => {
  if (
    !isItemDisabled(optionDisabled) &&
    event.currentTarget instanceof HTMLElement &&
    moveRovingFocus(root.value, `.${PARTS.item}`, event.currentTarget, event)
  ) {
    event.preventDefault();
    event.stopPropagation();
  }
};
</script>

<template>
  <div
    ref="root"
    role="group"
    :aria-label="label"
    :data-size="defaults.size"
    :data-disabled="disabled ? '' : undefined"
    :data-multiple="multiple ? '' : undefined"
    class="acme-toggle-group"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      :disabled="isItemDisabled(option.disabled)"
      :aria-pressed="active.includes(option.value)"
      :data-pressed="active.includes(option.value) ? '' : undefined"
      :data-disabled="isItemDisabled(option.disabled) ? '' : undefined"
      :tabindex="isItemDisabled(option.disabled) ? -1 : option.value === tabStop ? 0 : -1"
      :aria-label="option.iconOnly && option.icon ? option.label : undefined"
      :data-icon-only="option.iconOnly && option.icon ? '' : undefined"
      :class="PARTS.item"
      @focus="onItemFocus(option.value, option.disabled)"
      @click="onItemClick(option.value, option.disabled)"
      @keydown="onItemKeyDown($event, option.disabled)"
    >
      <Icon v-if="option.icon" :icon="option.icon" :size="iconSize" :class="PARTS.icon" />
      <span v-if="!(option.iconOnly && option.icon)" :class="PARTS.label">{{ option.label }}</span>
    </button>
    <template v-if="name !== undefined">
      <input
        v-for="value in active"
        :key="value"
        type="hidden"
        :name="name"
        :value="value"
        :disabled="disabled"
      />
    </template>
  </div>
</template>
