import { AgentApproval } from "@acme/ui";
import { useState } from "react";

export function AgentApprovalDemo() {
  const [status, setStatus] = useState<"pending" | "approved" | "rejected" | "edited">("pending");
  return (
    <div style={{ maxWidth: 460 }}>
      <AgentApproval
        title="Apply database migration"
        description="Adds an index on sessions(updated_at)."
        tone="medium"
        status={status}
        details="CREATE INDEX CONCURRENTLY idx_sessions_updated ON sessions(updated_at);"
        onApprove={() => setStatus("approved")}
        onReject={() => setStatus("rejected")}
        onEdit={() => setStatus("edited")}
      />
    </div>
  );
}
