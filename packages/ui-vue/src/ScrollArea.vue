<script setup lang="ts">
import { rootPart, SCROLL_AREA_PARTS, type ScrollAreaBaseProps } from "@acme/ui-core";

export type { ScrollOrientation } from "@acme/ui-core";
export type ScrollAreaProps = ScrollAreaBaseProps;

withDefaults(defineProps<ScrollAreaProps>(), {
  orientation: "vertical",
  fadeEdges: false,
  maxHeight: undefined,
});
</script>

<template>
  <div
    role="region"
    :aria-label="label"
    tabindex="0"
    :class="rootPart('ScrollArea')"
    :style="maxHeight !== undefined ? { maxHeight: `${maxHeight}px` } : undefined"
    :data-orientation="orientation"
    :data-fade-edges="fadeEdges ? 'true' : undefined"
  >
    <div :class="SCROLL_AREA_PARTS.viewport">
      <slot />
    </div>
  </div>
</template>
