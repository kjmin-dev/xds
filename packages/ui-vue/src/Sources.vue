<script setup lang="ts">
import { SOURCES_PARTS, type SourcesBaseProps, hasSourcePreview, rootPart } from "@acme/ui-core";
import { computed } from "vue";
import { useDefaults } from "./defaults.ts";
import HoverCard from "./HoverCard.vue";
import { useLabels } from "./labels.ts";
import SourceCitation from "./SourceCitation.vue";
import SourceText from "./SourceText.vue";

export type { SourceItem, SourcesVariant } from "@acme/ui-core";

export type SourcesProps = SourcesBaseProps;

// Inline citation pills, or a list of cited references. A pointer or the keyboard's focus on an
// inline citation shows its source beside it; a press chooses the source.
const props = withDefaults(defineProps<SourcesProps>(), {
  variant: undefined,
});
const emit = defineEmits<{
  select: [id: string];
}>();

const options = useDefaults("Sources", () => ({ variant: props.variant }));
const labels = useLabels();
const resolvedVariant = computed(() => options.value.variant ?? "inline");
const resolvedLabel = computed(() => props.label || labels.value.sources);
</script>

<template>
  <div
    role="region"
    :aria-label="resolvedLabel"
    :class="rootPart('Sources')"
    :data-variant="resolvedVariant"
  >
    <div :class="SOURCES_PARTS.header">
      <span :class="SOURCES_PARTS.label">{{ resolvedLabel }}</span>
      <span :class="SOURCES_PARTS.count">{{ items.length }}</span>
    </div>
    <ol :class="SOURCES_PARTS.list">
      <li v-for="(item, index) in items" :key="item.id" :class="SOURCES_PARTS.item">
        <HoverCard
          v-if="resolvedVariant === 'inline' && hasSourcePreview(item)"
          :class="SOURCES_PARTS.preview"
        >
          <template #trigger>
            <SourceCitation
              :item="item"
              :index="index"
              :snippet="false"
              @press="emit('select', item.id)"
            />
          </template>
          <SourceText :item="item" snippet />
        </HoverCard>
        <SourceCitation
          v-else
          :item="item"
          :index="index"
          :snippet="resolvedVariant === 'list'"
          @press="emit('select', item.id)"
        />
      </li>
    </ol>
  </div>
</template>
