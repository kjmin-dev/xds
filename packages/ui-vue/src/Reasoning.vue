<script setup lang="ts">
import { chevronDown, sparkles } from "@acme/tokens/icons";
import {
  REASONING_PARTS,
  type ReasoningBaseProps,
  countSeconds,
  reasoningDuration,
  reasoningStatusLabel,
  rootPart,
} from "@acme/ui-core";
import { computed, ref, useId, useTemplateRef, watch } from "vue";
import { useControllable } from "./controlled.ts";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";
import { usePanel } from "./panel.ts";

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
  "update:open": [open: boolean];
}>();

const labels = useLabels();
// `v-model:open`, written out rather than with defineModel: see useControllable. `openChange` is
// the same change for an app that listens with `@open-change`.
const { value: isOpen, set: setOpen } = useControllable<boolean | undefined>(
  "open",
  () => props.open,
  () => props.defaultOpen,
  (next) => {
    emit("update:open", next ?? false);
    emit("openChange", next ?? false);
  },
);
const triggerId = useId();
const panelId = useId();

const toggle = () => setOpen(!isOpen.value);
const panel = useTemplateRef<HTMLDivElement>("panel");
const { hidden } = usePanel(
  () => panel.value,
  () => isOpen.value ?? false,
  () => {
    if (!isOpen.value) toggle();
  },
);

const counts = computed(() => props.streaming && props.durationMs === undefined);
const seconds = ref<number>();
watch(
  counts,
  (isCounting, _, onCleanup) => {
    if (isCounting) onCleanup(countSeconds((next) => (seconds.value = next)));
  },
  // Only on the page: a server that draws it would count for ever.
  { flush: "post", immediate: typeof window !== "undefined" },
);
const duration = computed(() => reasoningDuration(props.durationMs, seconds.value));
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
      <!-- While it counts it is no news: the button's name would change every second. -->
      <span
        v-if="duration !== undefined"
        :class="REASONING_PARTS.duration"
        :aria-hidden="counts || undefined"
      >
        {{ duration }}
      </span>
      <span :class="REASONING_PARTS.chevron" aria-hidden="true">
        <Icon :icon="chevronDown" size="sm" />
      </span>
    </button>
    <div
      :id="panelId"
      ref="panel"
      :hidden="hidden"
      role="group"
      :aria-labelledby="triggerId"
      :aria-hidden="isOpen ? undefined : 'true'"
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
          <span :class="REASONING_PARTS.stepText">
            <span class="sr-only">{{ reasoningStatusLabel(step.status ?? "done", labels) }}</span>
            {{ step.label }}
            <span v-if="step.detail" :class="REASONING_PARTS.stepDetail">{{ step.detail }}</span>
          </span>
        </li>
      </ol>
    </div>
  </div>
</template>
