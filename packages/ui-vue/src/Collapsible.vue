<script setup lang="ts">
// Single-region disclosure toggled by a header button. A closed body is hidden, but the browser's
// find in page still opens it unless it is `disabled`.
import { chevronDown } from "@acme/tokens/icons";
import { COLLAPSIBLE_PARTS, type CollapsibleBaseProps, rootPart } from "@acme/ui-core";
import { computed, ref, useId, useTemplateRef } from "vue";
import Icon from "./Icon.vue";
import { usePanel } from "./panel.ts";

export type CollapsibleProps = CollapsibleBaseProps;

const props = withDefaults(defineProps<CollapsibleProps>(), {
  open: undefined,
  defaultOpen: false,
  disabled: false,
});
const emit = defineEmits<{
  openChange: [open: boolean];
}>();

const uncontrolledOpen = ref(props.defaultOpen);
const isOpen = computed(() => (props.open !== undefined ? props.open : uncontrolledOpen.value));
const panelId = useId();
const triggerId = useId();

const toggle = () => {
  if (props.disabled) return;
  const next = !isOpen.value;
  if (props.open === undefined) uncontrolledOpen.value = next;
  emit("openChange", next);
};
const panel = useTemplateRef<HTMLDivElement>("panel");
const { hidden } = usePanel(
  () => panel.value,
  () => isOpen.value,
  () => {
    if (!isOpen.value) toggle();
  },
  () => !props.disabled,
);
</script>

<template>
  <div :class="rootPart('Collapsible')" :data-open="isOpen ? 'true' : 'false'">
    <button
      :id="triggerId"
      type="button"
      :class="COLLAPSIBLE_PARTS.trigger"
      :aria-expanded="isOpen"
      :aria-controls="panelId"
      :disabled="disabled"
      @click="toggle"
    >
      <span :class="COLLAPSIBLE_PARTS.title">{{ title }}</span>
      <span :class="COLLAPSIBLE_PARTS.chevron" aria-hidden="true">
        <Icon :icon="chevronDown" size="sm" />
      </span>
    </button>
    <!-- A group and not a region, as an Accordion's body is: a page of these would fill the list of
         landmarks. -->
    <div
      :id="panelId"
      ref="panel"
      :hidden="hidden"
      role="group"
      :aria-labelledby="triggerId"
      :aria-hidden="isOpen ? undefined : 'true'"
      :class="COLLAPSIBLE_PARTS.panel"
    >
      <div :class="COLLAPSIBLE_PARTS.content">
        <slot />
      </div>
    </div>
  </div>
</template>
