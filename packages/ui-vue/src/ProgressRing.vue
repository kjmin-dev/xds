<script setup lang="ts">
// A determinate circular progress indicator, from 0 to 1, for uploads, downloads and timers.
import {
  PROGRESS_RING_PARTS as PARTS,
  type ProgressRingBaseProps,
  progressRingPercent,
  progressRingState,
} from "@acme/ui-core";
import { computed } from "vue";
import { useDefaults } from "./defaults.ts";

export type { ProgressRingSize } from "@acme/ui-core";
export type ProgressRingProps = ProgressRingBaseProps;

const props = defineProps<ProgressRingProps>();
const defaults = useDefaults("ProgressRing", () => ({ size: props.size }), { size: "md" });
const percent = computed(() => progressRingPercent(props.value));
const state = computed(() => progressRingState(percent.value));
</script>

<template>
  <div
    :data-size="defaults.size"
    :data-value="percent"
    data-max="100"
    :data-state="state"
    class="acme-progress-ring"
  >
    <svg
      role="progressbar"
      :aria-label="label"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="percent"
      :aria-valuetext="`${percent}%`"
      :data-state="state"
      :class="PARTS.circle"
    >
      <circle :class="PARTS.track" />
      <circle :class="PARTS.range" :style="{ '--percent': percent }" />
    </svg>
    <span v-if="showValue" aria-hidden="true" :class="PARTS.value">{{ percent }}%</span>
  </div>
</template>
