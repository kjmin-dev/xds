<script setup lang="ts">
import { SOURCES_PARTS, type SourcesBaseProps, rootPart, sourceDomain } from "@acme/ui-core";
import { computed } from "vue";
import { useDefaults } from "./defaults.ts";
import { useLabels } from "./labels.ts";

export type { SourceItem, SourcesVariant } from "@acme/ui-core";

export type SourcesProps = SourcesBaseProps;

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
        <button type="button" :class="SOURCES_PARTS.button" @click="emit('select', item.id)">
          <span :class="SOURCES_PARTS.index">{{ index + 1 }}</span>
          <span :class="SOURCES_PARTS.content">
            <span :class="SOURCES_PARTS.title">{{ item.title }}</span>
            <span v-if="sourceDomain(item)" :class="SOURCES_PARTS.domain">
              {{ sourceDomain(item) }}
            </span>
            <span v-if="resolvedVariant === 'list' && item.snippet" :class="SOURCES_PARTS.snippet">
              {{ item.snippet }}
            </span>
          </span>
        </button>
      </li>
    </ol>
  </div>
</template>
