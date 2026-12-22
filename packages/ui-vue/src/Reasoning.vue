<script setup lang="ts">
import { chevronDown, sparkles } from "@acme/tokens/icons";
import {
  REASONING_PARTS,
  type ReasoningBaseProps,
  formatDurationMs,
  rootPart,
} from "@acme/ui-core";
import { computed, ref, useId } from "vue";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";

export type { ReasoningStep, ReasoningStepStatus } from "@acme/ui-core";

export type ReasoningProps = ReasoningBaseProps;

const props = withDefaults(defineProps<ReasoningProps>(), {
  title: undefined,
  summary: undefined,
  streaming: false,
  durationMs: undefined,
  open: undefined,
  defaultOpen: false,
});
const emit = defineEmits<{
  openChange: [open: boolean];
}>();

const labels = useLabels();
const uncontrolledOpen = ref(props.defaultOpen);
const isOpen = computed(() => (props.open !== undefined ? props.open : uncontrolledOpen.value));
const triggerId = useId();
const panelId = useId();

const toggle = () => {
  const next = !isOpen.value;
  if (props.open === undefined) uncontrolledOpen.value = next;
  emit("openChange", next);
};
</script>

<template>
  <div
    :class="rootPart('Reasoning')"
    :data-open="isOpen ? 'true' : 'false'"
    :data-streaming="streaming ? 'true' : 'false'"
  >
    <button
      :id="triggerId"
      type="button"
      :class="REASONING_PARTS.trigger"
      :aria-expanded="isOpen"
      :aria-controls="panelId"
      @click="toggle"
    >
      <span :class="REASONING_PARTS.header">
        <span :class="REASONING_PARTS.icon" aria-hidden="true">
          <Icon :icon="sparkles" size="sm" />
        </span>
        <span :class="REASONING_PARTS.title">{{ title ?? labels.reasoning }}</span>
        <span v-if="summary" :class="REASONING_PARTS.summary">{{ summary }}</span>
      </span>
      <span v-if="durationMs !== undefined" :class="REASONING_PARTS.duration">
        {{ formatDurationMs(durationMs) }}
      </span>
      <span :class="REASONING_PARTS.chevron" aria-hidden="true">
        <Icon :icon="chevronDown" size="sm" />
      </span>
    </button>
    <div
      v-if="isOpen"
      :id="panelId"
      role="region"
      :aria-labelledby="triggerId"
      :class="REASONING_PARTS.panel"
    >
      <ol :class="REASONING_PARTS.list">
        <li
          v-for="step in steps"
          :key="step.id"
          :class="REASONING_PARTS.step"
          :data-status="step.status ?? 'done'"
        >
          <span :class="REASONING_PARTS.stepDot" aria-hidden="true" />
          <span :class="REASONING_PARTS.stepText">{{ step.text }}</span>
        </li>
      </ol>
    </div>
  </div>
</template>
