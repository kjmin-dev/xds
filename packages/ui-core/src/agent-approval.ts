import type { ComponentLabels } from "./labels.ts";

export type AgentApprovalTone = "low" | "medium" | "high";

export type AgentApprovalStatus = "pending" | "approved" | "rejected" | "edited";

export type AgentApprovalBaseProps = {
  title: string;
  description?: string;
  tone?: AgentApprovalTone;
  status?: AgentApprovalStatus;
  details?: string;
  approveLabel?: string;
  rejectLabel?: string;
  editLabel?: string;
};

export const AGENT_APPROVAL_PARTS = {
  root: "acme-agent-approval",
  header: "acme-agent-approval__header",
  titleGroup: "acme-agent-approval__title-group",
  title: "acme-agent-approval__title",
  risk: "acme-agent-approval__risk",
  status: "acme-agent-approval__status",
  description: "acme-agent-approval__description",
  details: "acme-agent-approval__details",
  actions: "acme-agent-approval__actions",
  approve: "acme-agent-approval__approve",
  reject: "acme-agent-approval__reject",
  edit: "acme-agent-approval__edit",
} as const;

const TONE_LABEL = {
  low: "riskLow",
  medium: "riskMedium",
  high: "riskHigh",
} as const satisfies Record<AgentApprovalTone, keyof ComponentLabels>;

const STATUS_LABEL = {
  pending: "statusPending",
  approved: "approved",
  rejected: "rejected",
  edited: "edited",
} as const satisfies Record<AgentApprovalStatus, keyof ComponentLabels>;

/** The name of a level of risk, among the labels. */
export function agentApprovalToneLabel(
  tone: AgentApprovalTone,
  labels: Pick<ComponentLabels, (typeof TONE_LABEL)[AgentApprovalTone]>,
): string {
  return labels[TONE_LABEL[tone]];
}

/** The name of what was decided, among the labels. */
export function agentApprovalStatusLabel(
  status: AgentApprovalStatus,
  labels: Pick<ComponentLabels, (typeof STATUS_LABEL)[AgentApprovalStatus]>,
): string {
  return labels[STATUS_LABEL[status]];
}
