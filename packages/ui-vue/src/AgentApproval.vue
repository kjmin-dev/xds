<script setup lang="ts">
import {
  AGENT_APPROVAL_PARTS,
  type AgentApprovalBaseProps,
  agentApprovalStatusLabel,
  agentApprovalToneLabel,
  rootPart,
} from "@acme/ui-core";
import { computed } from "vue";
import { useDefaults } from "./defaults.ts";
import { useLabels } from "./labels.ts";

export type { AgentApprovalStatus, AgentApprovalTone } from "@acme/ui-core";

export type AgentApprovalProps = AgentApprovalBaseProps & {
  onEdit?: () => void;
};

const props = withDefaults(defineProps<AgentApprovalProps>(), {
  status: "pending",
  tone: undefined,
  description: undefined,
  details: undefined,
  approveLabel: undefined,
  rejectLabel: undefined,
  editLabel: undefined,
  onEdit: undefined,
});
const emit = defineEmits<{
  approve: [];
  reject: [];
}>();

const options = useDefaults("AgentApproval", () => ({ tone: props.tone }));
const labels = useLabels();
const resolvedTone = computed(() => options.value.tone ?? "medium");
</script>

<template>
  <div
    role="region"
    :aria-label="title"
    :class="rootPart('AgentApproval')"
    :data-tone="resolvedTone"
    :data-status="status"
  >
    <div :class="AGENT_APPROVAL_PARTS.header">
      <div :class="AGENT_APPROVAL_PARTS.titleGroup">
        <p :class="AGENT_APPROVAL_PARTS.title">{{ title }}</p>
        <span :class="AGENT_APPROVAL_PARTS.risk">
          {{ agentApprovalToneLabel(resolvedTone, labels) }}
        </span>
      </div>
      <span v-if="status !== 'pending'" role="status" :class="AGENT_APPROVAL_PARTS.status">
        {{ agentApprovalStatusLabel(status, labels) }}
      </span>
    </div>
    <p v-if="description" :class="AGENT_APPROVAL_PARTS.description">{{ description }}</p>
    <pre v-if="details" :class="AGENT_APPROVAL_PARTS.details">{{ details }}</pre>
    <div v-if="status === 'pending'" :class="AGENT_APPROVAL_PARTS.actions">
      <button type="button" :class="AGENT_APPROVAL_PARTS.approve" @click="emit('approve')">
        {{ approveLabel ?? labels.approve }}
      </button>
      <button type="button" :class="AGENT_APPROVAL_PARTS.reject" @click="emit('reject')">
        {{ rejectLabel ?? labels.reject }}
      </button>
      <button v-if="onEdit" type="button" :class="AGENT_APPROVAL_PARTS.edit" @click="onEdit()">
        {{ editLabel ?? labels.edit }}
      </button>
    </div>
  </div>
</template>
