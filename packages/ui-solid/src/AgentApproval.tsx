import {
  AGENT_APPROVAL_PARTS,
  type AgentApprovalBaseProps,
  agentApprovalStatusLabel,
  agentApprovalToneLabel,
  classes,
  rootPart,
} from "@acme/ui-core";
import { Show } from "solid-js";
import { useDefaults } from "./Defaults.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { AgentApprovalStatus, AgentApprovalTone } from "@acme/ui-core";

export type AgentApprovalProps = AgentApprovalBaseProps &
  RootProps & {
    onApprove?: () => void;
    onReject?: () => void;
    onEdit?: () => void;
  };

const ROOT = rootPart("AgentApproval");

export function AgentApproval(props: AgentApprovalProps) {
  const defaults = useDefaults("AgentApproval");
  const labels = useLabels();
  const tone = () => props.tone ?? defaults().tone ?? "medium";
  const status = () => props.status ?? "pending";

  return (
    <div
      {...rootAttributes(props)}
      role="region"
      aria-label={props.title}
      class={classes(ROOT, props.class)}
      style={props.style}
      data-tone={tone()}
      data-status={status()}
    >
      <div class={AGENT_APPROVAL_PARTS.header}>
        <div class={AGENT_APPROVAL_PARTS.titleGroup}>
          <p class={AGENT_APPROVAL_PARTS.title}>{props.title}</p>
          <span class={AGENT_APPROVAL_PARTS.risk}>{agentApprovalToneLabel(tone(), labels())}</span>
        </div>
        <Show when={status() !== "pending"}>
          <span role="status" class={AGENT_APPROVAL_PARTS.status}>
            {agentApprovalStatusLabel(status(), labels())}
          </span>
        </Show>
      </div>
      <Show when={props.description}>
        {(desc) => <p class={AGENT_APPROVAL_PARTS.description}>{desc()}</p>}
      </Show>
      <Show when={props.details}>
        {(details) => <pre class={AGENT_APPROVAL_PARTS.details}>{details()}</pre>}
      </Show>
      <Show when={status() === "pending"}>
        <div class={AGENT_APPROVAL_PARTS.actions}>
          <button
            type="button"
            class={AGENT_APPROVAL_PARTS.approve}
            onClick={() => props.onApprove?.()}
          >
            {props.approveLabel ?? labels().approve}
          </button>
          <button
            type="button"
            class={AGENT_APPROVAL_PARTS.reject}
            onClick={() => props.onReject?.()}
          >
            {props.rejectLabel ?? labels().reject}
          </button>
          <Show when={props.onEdit}>
            <button
              type="button"
              class={AGENT_APPROVAL_PARTS.edit}
              onClick={() => props.onEdit?.()}
            >
              {props.editLabel ?? labels().edit}
            </button>
          </Show>
        </div>
      </Show>
    </div>
  );
}
