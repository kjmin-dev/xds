import type { AgentApprovalStatus } from "../../src/agent-approval.ts";
import { builder, type Screen } from "../../src/preview/model.ts";

/** A decision to make, in English and in Korean, and one already made. */
export function agentApproval(): Screen {
  const { ui, screen } = builder<{ release: AgentApprovalStatus; index: AgentApprovalStatus }>();
  return screen({ release: "pending", index: "pending" }, [
    ui.AgentApproval({
      title: "Deploy release",
      tone: "high",
      status: (state) => state.release,
      onApprove: () => ({ release: "approved" }),
      onReject: () => ({ release: "rejected" }),
      onEdit: () => ({ release: "edited" }),
    }),
    ui.Labels(
      { locale: "ko" },
      ui.AgentApproval({
        title: "Create index",
        tone: "low",
        status: (state) => state.index,
        onApprove: () => ({ index: "approved" }),
      }),
    ),
  ]);
}
