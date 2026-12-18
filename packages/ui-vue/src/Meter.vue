<script setup lang="ts">
import {
  METER_PARTS,
  type MeterBaseProps,
  meterPercent,
  resolveMeterTone,
  rootPart,
} from "@acme/ui-core";
import { computed, useId } from "vue";

export type { MeterTone } from "@acme/ui-core";

export type MeterProps = MeterBaseProps;

const props = withDefaults(defineProps<MeterProps>(), {
  min: 0,
  max: 100,
  tone: "auto",
});

const labelId = useId();
const clamped = computed(() => Math.min(props.max, Math.max(props.min, props.value)));
const percent = computed(() => meterPercent(props.value, props.min, props.max));
const resolved = computed(() =>
  resolveMeterTone({
    value: props.value,
    min: props.min,
    max: props.max,
    low: props.low,
    high: props.high,
    optimum: props.optimum,
    tone: props.tone,
  }),
);
</script>

<template>
  <div :class="[rootPart('Meter'), METER_PARTS.root]">
    <div :class="METER_PARTS.header">
      <span :id="labelId" :class="METER_PARTS.label">{{ label }}</span>
      <span v-if="valueLabel" :class="METER_PARTS.value">{{ valueLabel }}</span>
    </div>
    <div
      role="meter"
      :aria-labelledby="labelId"
      :aria-valuenow="clamped"
      :aria-valuemin="min"
      :aria-valuemax="max"
      :aria-valuetext="valueLabel"
      :class="METER_PARTS.track"
    >
      <div
        :class="[METER_PARTS.fill, `${METER_PARTS.fill}--${resolved}`]"
        :style="{ width: `${percent}%` }"
      />
    </div>
  </div>
</template>
