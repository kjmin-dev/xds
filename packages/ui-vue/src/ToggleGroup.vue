<script setup lang="ts" generic="Value extends string = string">
// A group of related toggle buttons with roving keyboard focus, for formatting toolbars and view
// toggles. Supports single (deselectable) and multiple selection, optional icons, and per-item
// disabled states.
import {
  TOGGLE_GROUP_PARTS as PARTS,
  type ToggleGroupBaseProps,
  toggleGroupMachineProps,
  toggleGroupValues,
} from "@acme/ui-core";
import * as toggleGroup from "@zag-js/toggle-group";
import { normalizeProps, useMachine } from "@zag-js/vue";
import { computed, useId, useTemplateRef } from "vue";
import { useControllable, useFormReset } from "./controlled.ts";
import { useDefaults } from "./defaults.ts";
import Icon from "./Icon.vue";

export type { ToggleGroupOption } from "@acme/ui-core";
export type ToggleGroupProps<Value extends string = string> = ToggleGroupBaseProps<Value>;

const props = defineProps<ToggleGroupProps<Value> & { id?: string }>();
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
const machineId = useId();
const service = useMachine(
  toggleGroup.machine,
  computed(() => ({
    id: machineId,
    ids: { root: props.id },
    ...toggleGroupMachineProps(
      { multiple: props.multiple ?? false, disabled: props.disabled ?? false },
      active.value,
    ),
    onValueChange: (details: toggleGroup.ValueChangeDetails) => {
      setValues(
        toggleGroupValues(props.options, details.value as Value[], props.multiple ?? false),
      );
    },
  })),
);
const api = computed(() => toggleGroup.connect(service, normalizeProps));
const iconSize = computed(() => (defaults.value.size === "sm" ? "sm" : "md"));
</script>

<template>
  <div
    ref="root"
    v-bind="api.getRootProps()"
    :id="props.id ?? api.getRootProps().id"
    :aria-label="label"
    :data-size="defaults.size"
    class="acme-toggle-group"
  >
    <button
      v-for="option in options"
      :key="option.value"
      v-bind="api.getItemProps({ value: option.value, disabled: option.disabled })"
      :aria-label="option.iconOnly && option.icon ? option.label : undefined"
      :data-icon-only="option.iconOnly && option.icon ? '' : undefined"
      :class="PARTS.item"
    >
      <Icon v-if="option.icon" :name="option.icon" :size="iconSize" :class="PARTS.icon" />
      <span v-if="!(option.iconOnly && option.icon)" :class="PARTS.label">{{ option.label }}</span>
    </button>
    <template v-if="name !== undefined">
      <input v-for="value in active" :key="value" type="hidden" :name="name" :value="value" />
    </template>
  </div>
</template>
