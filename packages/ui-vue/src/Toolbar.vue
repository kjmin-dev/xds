<script setup lang="ts">
import { moveToolbarFocus, rootPart, type ToolbarBaseProps } from "@acme/ui-core";
import { useTemplateRef } from "vue";

export type { ToolbarOrientation } from "@acme/ui-core";
export type ToolbarProps = ToolbarBaseProps;

const props = withDefaults(defineProps<ToolbarProps>(), {
  orientation: "horizontal",
});

const rootEl = useTemplateRef<HTMLDivElement>("rootEl");
</script>

<template>
  <div
    ref="rootEl"
    role="toolbar"
    :aria-label="label"
    :aria-orientation="orientation"
    :data-orientation="orientation"
    :class="rootPart('Toolbar')"
    @keydown="moveToolbarFocus(rootEl, $event, props.orientation)"
  >
    <slot />
  </div>
</template>
