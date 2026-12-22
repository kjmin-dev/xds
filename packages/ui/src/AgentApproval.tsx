import {
  AGENT_APPROVAL_PARTS,
  type AgentApprovalBaseProps,
  agentApprovalStatusLabel,
  agentApprovalToneLabel,
  classes,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { useDefaults } from "./Defaults.tsx";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";

export type { AgentApprovalStatus, AgentApprovalTone } from "@acme/ui-core";

export type AgentApprovalProps = AgentApprovalBaseProps &
  RootProps & {
    onApprove?: () => void;
    onReject?: () => void;
    onEdit?: () => void;
  };

/** Inline human-in-the-loop confirmation card for approving, rejecting, or editing an agent action. */
export function AgentApproval(props: AgentApprovalProps) {
  const defaults = useDefaults("AgentApproval");
  const labels = useLabels();
  const {
    title,
    description,
    status = "pending",
    details,
    approveLabel,
    rejectLabel,
    editLabel,
    onApprove,
    onReject,
    onEdit,
    className,
    style,
  } = props;
  const tone = props.tone ?? defaults.tone ?? "medium";
  const resolvedApprove = approveLabel ?? labels.approve;
  const resolvedReject = rejectLabel ?? labels.reject;
  const resolvedEdit = editLabel ?? labels.edit;

  return (
    <div
      {...rootAttributes(props)}
      role="region"
      aria-label={title}
      className={classes(rootPart("AgentApproval"), className)}
      style={style}
      data-tone={tone}
      data-status={status}
    >
      <div className={AGENT_APPROVAL_PARTS.header}>
        <div className={AGENT_APPROVAL_PARTS.titleGroup}>
          <p className={AGENT_APPROVAL_PARTS.title}>{title}</p>
          <span className={AGENT_APPROVAL_PARTS.risk}>{agentApprovalToneLabel(tone, labels)}</span>
        </div>
        {status !== "pending" && (
          <span role="status" className={AGENT_APPROVAL_PARTS.status}>
            {agentApprovalStatusLabel(status, labels)}
          </span>
        )}
      </div>
      {description && <p className={AGENT_APPROVAL_PARTS.description}>{description}</p>}
      {details && <pre className={AGENT_APPROVAL_PARTS.details}>{details}</pre>}
      {status === "pending" && (
        <div className={AGENT_APPROVAL_PARTS.actions}>
          <button type="button" className={AGENT_APPROVAL_PARTS.approve} onClick={onApprove}>
            {resolvedApprove}
          </button>
          <button type="button" className={AGENT_APPROVAL_PARTS.reject} onClick={onReject}>
            {resolvedReject}
          </button>
          {onEdit && (
            <button type="button" className={AGENT_APPROVAL_PARTS.edit} onClick={onEdit}>
              {resolvedEdit}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
