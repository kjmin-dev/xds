<script setup lang="ts">
import { rootPart, TIMELINE_PARTS, type TimelineBaseProps } from "@acme/ui-core";

export type { TimelineItem, TimelineTone } from "@acme/ui-core";

export type TimelineProps = TimelineBaseProps;

defineProps<TimelineProps>();
</script>

<template>
  <ol :class="[rootPart('Timeline'), TIMELINE_PARTS.root]">
    <li v-for="item in items" :key="item.id" :class="TIMELINE_PARTS.item">
      <div :class="TIMELINE_PARTS.rail" aria-hidden="true">
        <span :class="[TIMELINE_PARTS.dot, `${TIMELINE_PARTS.dot}--${item.tone ?? 'neutral'}`]" />
        <span :class="TIMELINE_PARTS.line" />
      </div>
      <div :class="TIMELINE_PARTS.content">
        <div :class="TIMELINE_PARTS.header">
          <span :class="TIMELINE_PARTS.title">{{ item.title }}</span>
          <span v-if="item.timestamp" :class="TIMELINE_PARTS.timestamp">{{ item.timestamp }}</span>
        </div>
        <p v-if="item.description" :class="TIMELINE_PARTS.description">{{ item.description }}</p>
      </div>
    </li>
  </ol>
</template>
