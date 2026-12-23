<script setup lang="ts">
import { SOURCES_PARTS, type SourceItem, sourceDomain } from "@acme/ui-core";
import { computed } from "vue";

const props = defineProps<{ item: SourceItem; snippet: boolean }>();
const domain = computed(() => sourceDomain(props.item));
</script>

<template>
  <span :class="SOURCES_PARTS.title">{{ item.title }}</span>
  <span v-if="domain" :class="SOURCES_PARTS.domain">{{ domain }}</span>
  <span v-if="snippet && item.snippet" :class="SOURCES_PARTS.snippet">{{ item.snippet }}</span>
</template>
