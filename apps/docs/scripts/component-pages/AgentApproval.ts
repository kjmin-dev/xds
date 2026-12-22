import type { Component } from "../components.ts";

export const AgentApprovalPage: Component = {
  name: "AgentApproval",
  slug: "agent-approval",
  summary:
    "Inline human-in-the-loop confirmation card for approving, rejecting, or editing a proposed agent action with risk level and status.",
  guidance: [
    "Use `tone` (`low`, `medium`, `high`) to signal action risk alongside explicit action buttons.",
    "Once decided (`approved`, `rejected`, or `edited`), the action buttons are replaced by the status badge.",
  ],
  example:
    'import { AgentApproval } from "@acme/ui";\n\n<AgentApproval\n  title="Apply database migration"\n  description="Adds an index on sessions(updated_at)."\n  tone="medium"\n  status="pending"\n  onApprove={approve}\n  onReject={reject}\n/>',
  exampleLanguage: "tsx",
  props: [
    { name: "title", type: "string", description: "Required. Summary of the proposed action." },
    { name: "description", type: "string", description: "Optional explanation of the impact." },
    {
      name: "tone",
      type: '"low" | "medium" | "high"',
      description: 'Risk level accent. Defaults to `"medium"`.',
    },
    {
      name: "status",
      type: '"pending" | "approved" | "rejected" | "edited"',
      description: 'Decision state. Defaults to `"pending"`.',
    },
    { name: "details", type: "string", description: "Optional monospace command or payload." },
    { name: "approveLabel", type: "string", description: "Overrides `Labels.approve`." },
    { name: "rejectLabel", type: "string", description: "Overrides `Labels.reject`." },
    { name: "editLabel", type: "string", description: "Overrides `Labels.edit`." },
    { name: "onApprove", type: "() => void", description: "Called when the user approves." },
    { name: "onReject", type: "() => void", description: "Called when the user rejects." },
    { name: "onEdit", type: "() => void", description: "Called when the user chooses to edit." },
  ],
  demo: "web",
  preview: "AgentApproval",
};
