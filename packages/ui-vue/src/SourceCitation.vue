<script setup lang="ts">
import { SOURCES_PARTS, type SourceItem } from "@acme/ui-core";
import SourceText from "./SourceText.vue";
import { useTrigger } from "./trigger.ts";

// The control of a source, which the HoverCard around it opens from.
defineProps<{ item: SourceItem; index: number; snippet: boolean }>();
const emit = defineEmits<{ press: [] }>();
const attributes = useTrigger(() => ({
  class: SOURCES_PARTS.button,
  onClick: () => emit("press"),
}));
</script>

<template>
  <button v-bind="attributes" type="button">
    <span :class="SOURCES_PARTS.index">{{ index + 1 }}</span>
    <span :class="SOURCES_PARTS.content"><SourceText :item="item" :snippet="snippet" /></span>
  </button>
</template>
