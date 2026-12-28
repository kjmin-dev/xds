<script setup lang="ts">
import { chevronDown } from "@acme/tokens/icons";
import {
  TOOL_CALL_PARTS,
  type ToolCallBaseProps,
  formatToolDurationMs,
  rootPart,
  toolCallStatusLabel,
} from "@acme/ui-core";
import { useId, useTemplateRef } from "vue";
import { useControllable } from "./controlled.ts";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";
import { usePanel } from "./panel.ts";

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
        <span :class="TOOL_CALL_PARTS.status">{{ toolCallStatusLabel(status, labels) }}</span>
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
      :id="panelId"
      ref="panel"
      :hidden="hidden"
      role="group"
      :aria-labelledby="triggerId"
      :aria-hidden="isOpen ? undefined : 'true'"
      :class="TOOL_CALL_PARTS.panel"
    >
      <div v-if="input" :class="TOOL_CALL_PARTS.section">
        <span :class="TOOL_CALL_PARTS.sectionLabel">{{ labels.toolInput }}</span>
        <pre :class="TOOL_CALL_PARTS.code">{{ input }}</pre>
      </div>
      <div v-if="output" :class="TOOL_CALL_PARTS.section">
        <span :class="TOOL_CALL_PARTS.sectionLabel">{{ labels.toolOutput }}</span>
        <pre :class="TOOL_CALL_PARTS.code">{{ output }}</pre>
      </div>
    </div>
  </div>
</template>
