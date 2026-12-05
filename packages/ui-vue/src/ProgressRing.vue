<script setup lang="ts">
// A determinate circular progress indicator, from 0 to 1, for uploads, downloads and timers.
import {
  PROGRESS_RING_PARTS as PARTS,
  type ProgressRingBaseProps,
  progressRingMachineProps,
  progressRingPercent,
} from "@acme/ui-core";
import * as progress from "@zag-js/progress";
import { normalizeProps, useMachine } from "@zag-js/vue";
import { computed, useId } from "vue";
import { useDefaults } from "./defaults.ts";

export type { ProgressRingSize } from "@acme/ui-core";
export type ProgressRingProps = ProgressRingBaseProps;

const props = defineProps<ProgressRingProps & { id?: string }>();
const defaults = useDefaults("ProgressRing", () => ({ size: props.size }), { size: "md" });
const machineId = useId();
const service = useMachine(
  progress.machine,
  computed(() => ({
    id: machineId,
    ids: { root: props.id },
    ...progressRingMachineProps(props.value),
  })),
);
const api = computed(() => progress.connect(service, normalizeProps));
const circleProps = computed(() => {
  const { "aria-labelledby": _labelledBy, ...rest } = api.value.getCircleProps();
  return rest;
});
const percent = computed(() => progressRingPercent(props.value));
</script>

<template>
  <div
    v-bind="api.getRootProps()"
    :id="props.id ?? api.getRootProps().id"
    :data-size="defaults.size"
    class="acme-progress-ring"
  >
    <svg v-bind="circleProps" :aria-label="label" :class="PARTS.circle">
      <circle v-bind="api.getCircleTrackProps()" :class="PARTS.track" />
      <circle v-bind="api.getCircleRangeProps()" :class="PARTS.range" />
    </svg>
    <span v-if="showValue" aria-hidden="true" :class="PARTS.value">{{ percent }}%</span>
  </div>
</template>
