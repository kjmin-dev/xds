<script setup lang="ts">
import {
  rootPart,
  SPARKLINE_PARTS,
  type SparklineBaseProps,
  sparklineBars,
  sparklinePoints,
} from "@acme/ui-core";
import { computed } from "vue";

export type { SparklineTone, SparklineVariant } from "@acme/ui-core";

export type SparklineProps = SparklineBaseProps;

const props = withDefaults(defineProps<SparklineProps>(), {
  variant: "line",
  tone: "accent",
  width: 96,
  height: 28,
});

const points = computed(() => sparklinePoints(props.data, props.width, props.height));
const bars = computed(() => sparklineBars(props.data, props.width, props.height));
</script>

<template>
  <svg
    role="img"
    :aria-label="label"
    :width="width"
    :height="height"
    :viewBox="`0 0 ${width} ${height}`"
    :class="[rootPart('Sparkline'), SPARKLINE_PARTS.root, `${SPARKLINE_PARTS.root}--${tone}`]"
  >
    <template v-if="variant === 'bar'">
      <rect
        v-for="(bar, index) in bars"
        :key="index"
        :x="bar.x"
        :y="bar.y"
        :width="bar.width"
        :height="bar.height"
        :rx="1"
        :class="SPARKLINE_PARTS.bar"
      />
    </template>
    <polyline v-else :points="points" :class="SPARKLINE_PARTS.line" />
  </svg>
</template>
