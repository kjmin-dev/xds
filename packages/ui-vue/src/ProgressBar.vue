<script setup lang="ts">
// How far along something is, from 0 to 1. Without a value the work is of unknown length.
// `label` says what is progressing; a screen reader reads it with the percentage.
import {
  classes,
  type ProgressBarBaseProps,
  progressBarClass,
  progressBarState,
  rootPart,
} from "@acme/ui-core";
import { computed } from "vue";

export type ProgressBarProps = ProgressBarBaseProps;

const { value, label } = defineProps<ProgressBarProps>();
const state = computed(() => progressBarState(value));
</script>

<template>
  <div
    role="progressbar"
    :aria-label="label"
    :aria-valuemin="0"
    :aria-valuemax="100"
    :aria-valuenow="state.percent"
    :class="classes(rootPart('ProgressBar'), progressBarClass)"
  >
    <div :class="state.fill" :style="{ width: state.width }" />
  </div>
</template>
