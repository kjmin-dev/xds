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

export function agentApprovalToneLabel(tone: AgentApprovalTone): string {
  if (tone === "low") return "Low risk";
  if (tone === "high") return "High risk";
  return "Medium risk";
}

export function agentApprovalStatusLabel(status: AgentApprovalStatus): string {
  if (status === "approved") return "Approved";
  if (status === "rejected") return "Rejected";
  if (status === "edited") return "Edited";
  return "Pending";
}
