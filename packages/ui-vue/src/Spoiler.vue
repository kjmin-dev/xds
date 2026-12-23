<script setup lang="ts">
// Cuts long content off after a number of lines, with a toggle that shows the rest. Content that
// fits has no toggle. Without `expanded` it keeps its own state, from `defaultExpanded`.
import { rootPart, SPOILER_PARTS, type SpoilerBaseProps, watchSpoiler } from "@acme/ui-core";
import { ref, useId, useTemplateRef, watch } from "vue";
import { useControllable } from "./controlled.ts";
import { useLabels } from "./labels.ts";

export type SpoilerProps = SpoilerBaseProps;

const props = withDefaults(defineProps<SpoilerProps>(), {
  maxLines: 3,
  expanded: undefined,
  defaultExpanded: false,
  expandLabel: undefined,
  collapseLabel: undefined,
});
const emit = defineEmits<{
  expandedChange: [expanded: boolean];
}>();
defineSlots<{ default(): unknown }>();

const labels = useLabels();
const contentId = useId();
const { value: open, set } = useControllable(
  "expanded",
  () => props.expanded ?? false,
  () => props.defaultExpanded,
  (next) => emit("expandedChange", next),
);
const content = useTemplateRef<HTMLDivElement>("content");
const clamped = ref(false);
watch(
  content,
  (element, _, onCleanup) => {
    if (element) onCleanup(watchSpoiler(element, (next) => (clamped.value = next)));
  },
  { flush: "post" },
);
</script>

<template>
  <div
    role="region"
    :aria-label="label"
    :class="rootPart('Spoiler')"
    :data-expanded="open ? 'true' : 'false'"
  >
    <div
      :id="contentId"
      ref="content"
      :class="SPOILER_PARTS.content"
      :style="{ '--acme-spoiler-max-lines': String(maxLines) }"
    >
      <slot />
    </div>
    <button
      v-if="clamped"
      type="button"
      :class="SPOILER_PARTS.toggle"
      :aria-expanded="open"
      :aria-controls="contentId"
      @click="set(!open)"
    >
      {{ open ? (collapseLabel ?? labels.showLess) : (expandLabel ?? labels.showMore) }}
    </button>
  </div>
</template>
