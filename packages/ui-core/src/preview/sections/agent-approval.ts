import { el, keep, ui } from "../kit.ts";

export const agentApproval = () => [
  el(
    "div",
    { class: "flex max-w-2xl flex-col gap-3" },
    ui.AgentApproval({
      title: "Apply database migration",
      description: "Adds an index on sessions(user_id) in production.",
      tone: "high",
      status: "pending",
      details: "CREATE INDEX CONCURRENTLY idx_sessions_user ON sessions(user_id);",
      onApprove: keep,
      onReject: keep,
      onEdit: keep,
    }),
    ui.AgentApproval({ title: "Format repository files", tone: "low", status: "approved" }),
    ui.AgentApproval({ title: "Delete unused branches", tone: "medium", status: "rejected" }),
    ui.AgentApproval({ title: "Send the release notes", tone: "low", status: "edited" }),
  ),
];
