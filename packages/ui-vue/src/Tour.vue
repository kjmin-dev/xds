<script setup lang="ts">
import { clampTourStep, rootPart, TOUR_PARTS, type TourBaseProps } from "@acme/ui-core";
import { computed } from "vue";
import { useLabels } from "./labels.ts";

export type { TourStep } from "@acme/ui-core";
export type TourProps = TourBaseProps;

const props = withDefaults(defineProps<TourProps>(), {
  currentStep: 0,
  skipLabel: undefined,
  previousLabel: undefined,
  nextLabel: undefined,
  finishLabel: undefined,
});
const emit = defineEmits<{
  stepChange: [step: number];
  openChange: [open: boolean];
  complete: [];
}>();

const labels = useLabels();
const safeStep = computed(() => clampTourStep(props.currentStep, props.steps.length));
const step = computed(() => props.steps[safeStep.value]);
const isFirst = computed(() => safeStep.value <= 0);
const isLast = computed(() => safeStep.value >= props.steps.length - 1);

const finish = () => {
  emit("complete");
  emit("openChange", false);
};
</script>

<template>
  <div v-if="open && step" role="dialog" :aria-label="step.title" :class="rootPart('Tour')">
    <div :class="TOUR_PARTS.header">
      <h3 :class="TOUR_PARTS.title">{{ step.title }}</h3>
      <span :class="TOUR_PARTS.counter">{{ safeStep + 1 }} / {{ steps.length }}</span>
    </div>
    <p :class="TOUR_PARTS.description">{{ step.description }}</p>
    <div :class="TOUR_PARTS.footer">
      <button type="button" :class="TOUR_PARTS.skip" @click="emit('openChange', false)">
        {{ skipLabel ?? labels.skip }}
      </button>
      <div :class="TOUR_PARTS.nav">
        <button
          type="button"
          :class="TOUR_PARTS.previous"
          :disabled="isFirst"
          @click="emit('stepChange', safeStep - 1)"
        >
          {{ previousLabel ?? labels.back }}
        </button>
        <button v-if="isLast" type="button" :class="TOUR_PARTS.finish" @click="finish">
          {{ finishLabel ?? labels.finish }}
        </button>
        <button
          v-else
          type="button"
          :class="TOUR_PARTS.next"
          @click="emit('stepChange', safeStep + 1)"
        >
          {{ nextLabel ?? "Next" }}
        </button>
      </div>
    </div>
  </div>
</template>
