<script setup lang="ts">
import { chevronDown } from "@acme/tokens/icons";
import {
  TOOL_CALL_PARTS,
  type ToolCallBaseProps,
  formatToolDurationMs,
  rootPart,
  toolCallStatusLabel,
} from "@acme/ui-core";
import { computed, ref, useId } from "vue";
import Icon from "./Icon.vue";

export type { ToolCallStatus } from "@acme/ui-core";

export type ToolCallProps = ToolCallBaseProps;

const props = withDefaults(defineProps<ToolCallProps>(), {
  input: undefined,
  output: undefined,
  durationMs: undefined,
  open: undefined,
  defaultOpen: false,
});
const emit = defineEmits<{
  openChange: [open: boolean];
}>();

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
  <div :class="rootPart('ToolCall')" :data-status="status" :data-open="isOpen ? 'true' : 'false'">
    <button
      :id="triggerId"
      type="button"
      :class="TOOL_CALL_PARTS.trigger"
      :aria-expanded="isOpen"
      :aria-controls="panelId"
      @click="toggle"
    >
      <span :class="TOOL_CALL_PARTS.header">
        <span :class="TOOL_CALL_PARTS.status">{{ toolCallStatusLabel(status) }}</span>
        <span :class="TOOL_CALL_PARTS.name">{{ name }}</span>
      </span>
      <span :class="TOOL_CALL_PARTS.meta">
        <span v-if="durationMs !== undefined" :class="TOOL_CALL_PARTS.duration">
          {{ formatToolDurationMs(durationMs) }}
        </span>
        <span :class="TOOL_CALL_PARTS.chevron" aria-hidden="true">
          <Icon :icon="chevronDown" size="sm" />
        </span>
      </span>
    </button>
    <div
      v-if="isOpen"
      :id="panelId"
      role="region"
      :aria-labelledby="triggerId"
      :class="TOOL_CALL_PARTS.panel"
    >
      <div v-if="input" :class="TOOL_CALL_PARTS.section">
        <span :class="TOOL_CALL_PARTS.sectionLabel">Input</span>
        <pre :class="TOOL_CALL_PARTS.code">{{ input }}</pre>
      </div>
      <div v-if="output" :class="TOOL_CALL_PARTS.section">
        <span :class="TOOL_CALL_PARTS.sectionLabel">Output</span>
        <pre :class="TOOL_CALL_PARTS.code">{{ output }}</pre>
      </div>
    </div>
  </div>
</template>
