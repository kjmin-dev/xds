<script setup lang="ts">
import { nameLabel, rootPart, STAT_CARD_PARTS, type StatCardBaseProps } from "@acme/ui-core";
import { computed } from "vue";
import { useLabels } from "./labels.ts";
import Sparkline from "./Sparkline.vue";

export type { StatDeltaTone } from "@acme/ui-core";

export type StatCardProps = StatCardBaseProps;

const props = withDefaults(defineProps<StatCardProps>(), {
  deltaTone: "neutral",
});

const labels = useLabels();

const sparkTone = computed(() =>
  props.deltaTone === "success" ? "success" : props.deltaTone === "danger" ? "danger" : "accent",
);
</script>

<template>
  <section :class="[rootPart('StatCard'), STAT_CARD_PARTS.root]">
    <div :class="STAT_CARD_PARTS.header">
      <span :class="STAT_CARD_PARTS.label">{{ label }}</span>
    </div>
    <div :class="STAT_CARD_PARTS.body">
      <div :class="STAT_CARD_PARTS.valueRow">
        <span :class="STAT_CARD_PARTS.value">{{ value }}</span>
        <span
          v-if="delta"
          :class="[STAT_CARD_PARTS.delta, `${STAT_CARD_PARTS.delta}--${deltaTone}`]"
        >
          {{ delta }}
        </span>
      </div>
      <Sparkline
        v-if="sparkline && sparkline.length > 0"
        :data="sparkline"
        :label="nameLabel(labels.trend, label)"
        :tone="sparkTone"
        :class="STAT_CARD_PARTS.sparkline"
      />
    </div>
    <p v-if="description" :class="STAT_CARD_PARTS.description">{{ description }}</p>
  </section>
</template>
