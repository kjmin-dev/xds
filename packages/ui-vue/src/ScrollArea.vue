<script setup lang="ts">
// A box that scrolls what it holds, with the design system's scrollbars. With `fadeEdges` the
// content fades at each edge that has more beyond it. It takes the focus, so that the keyboard
// scrolls it.
import {
  followScrollEdges,
  rootPart,
  SCROLL_AREA_PARTS,
  type ScrollAreaBaseProps,
} from "@acme/ui-core";
import { useTemplateRef, watch } from "vue";

export type { ScrollOrientation } from "@acme/ui-core";
export type ScrollAreaProps = ScrollAreaBaseProps;

const {
  label,
  orientation = "vertical",
  fadeEdges = false,
  maxHeight,
} = defineProps<ScrollAreaProps>();
defineSlots<{ default(): unknown }>();

const viewport = useTemplateRef<HTMLDivElement>("viewport");
watch(
  [viewport, () => fadeEdges],
  ([element, fades], _, onCleanup) => {
    if (element && fades) onCleanup(followScrollEdges(element));
  },
  { flush: "post" },
);
</script>

<template>
  <div
    :class="rootPart('ScrollArea')"
    :style="maxHeight === undefined ? undefined : { maxHeight: `${maxHeight}px` }"
    :data-orientation="orientation"
    :data-fade-edges="fadeEdges ? 'true' : undefined"
  >
    <div
      ref="viewport"
      role="region"
      :aria-label="label"
      tabindex="0"
      :class="SCROLL_AREA_PARTS.viewport"
    >
      <div :class="SCROLL_AREA_PARTS.content"><slot /></div>
    </div>
  </div>
</template>
