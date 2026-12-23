<script setup lang="ts">
// A row of controls that is one stop of the Tab key, the control focused last. The arrow keys,
// Home and End move between the controls, whichever they are.
import { manageToolbar, rootPart, type ToolbarBaseProps } from "@acme/ui-core";
import { useTemplateRef, watch } from "vue";

export type { ToolbarOrientation } from "@acme/ui-core";
export type ToolbarProps = ToolbarBaseProps;

const { label, orientation = "horizontal" } = defineProps<ToolbarProps>();
defineSlots<{ default(): unknown }>();

const root = useTemplateRef<HTMLDivElement>("root");
watch(
  [root, () => orientation],
  ([element, axis], _, onCleanup) => {
    if (element) onCleanup(manageToolbar(element, axis));
  },
  { flush: "post" },
);
</script>

<template>
  <div
    ref="root"
    role="toolbar"
    :aria-label="label"
    :aria-orientation="orientation"
    :data-orientation="orientation"
    :class="rootPart('Toolbar')"
  >
    <slot />
  </div>
</template>
