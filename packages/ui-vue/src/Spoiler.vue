<script setup lang="ts">
import { rootPart, SPOILER_PARTS, type SpoilerBaseProps } from "@acme/ui-core";
import { computed, ref, useId } from "vue";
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

const labels = useLabels();
const contentId = useId();
const internal = ref(props.defaultExpanded);
const isExpanded = computed(() => (props.expanded !== undefined ? props.expanded : internal.value));

const toggle = () => {
  const next = !isExpanded.value;
  if (props.expanded === undefined) internal.value = next;
  emit("expandedChange", next);
};
</script>

<template>
  <div
    role="region"
    :aria-label="label"
    :class="rootPart('Spoiler')"
    :data-expanded="isExpanded ? 'true' : 'false'"
  >
    <div
      :id="contentId"
      :class="SPOILER_PARTS.content"
      :style="{ '--acme-spoiler-max-lines': String(maxLines) }"
    >
      <slot />
    </div>
    <button
      type="button"
      :class="SPOILER_PARTS.toggle"
      :aria-expanded="isExpanded"
      :aria-controls="contentId"
      @click="toggle"
    >
      {{ isExpanded ? (collapseLabel ?? labels.showLess) : (expandLabel ?? labels.showMore) }}
    </button>
  </div>
</template>
