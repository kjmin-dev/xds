import { AgentApproval } from "@acme/ui";
import { send, type View } from "./helpers.tsx";

export const view: View<"AgentApproval"> = ({ props }) => (
  <AgentApproval
    title={props.title ?? ""}
    description={props.description}
    tone={props.tone}
    status={props.status}
    details={props.details}
    approveLabel={props.approveLabel}
    rejectLabel={props.rejectLabel}
    editLabel={props.editLabel}
    onApprove={send(props.onApprove)}
    onReject={send(props.onReject)}
    onEdit={send(props.onEdit)}
  />
);
