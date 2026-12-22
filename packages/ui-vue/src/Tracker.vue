<script setup lang="ts">
import { rootPart, TRACKER_PARTS, type TrackerBaseProps } from "@acme/ui-core";
import { useDefaults } from "./defaults.ts";

export type { TrackerSegment, TrackerSize, TrackerTone } from "@acme/ui-core";
export type TrackerProps = TrackerBaseProps;

const props = defineProps<TrackerProps>();
const defaults = useDefaults("Tracker", () => ({ size: props.size }), { size: "md" });
</script>

<template>
  <div role="group" :aria-label="label" :data-size="defaults.size" :class="rootPart('Tracker')">
    <span
      v-for="segment in segments"
      :key="segment.id"
      :class="TRACKER_PARTS.segment"
      :data-tone="segment.tone"
      :title="segment.label"
      :role="segment.label ? 'img' : undefined"
      :aria-label="segment.label || undefined"
    />
  </div>
</template>
