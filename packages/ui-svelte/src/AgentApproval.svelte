<script module lang="ts">
  import type { AgentApprovalBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { AgentApprovalStatus, AgentApprovalTone } from "@acme/ui-core";

  export type AgentApprovalProps = AgentApprovalBaseProps &
    RootProps & {
      onApprove?: () => void;
      onReject?: () => void;
      onEdit?: () => void;
    };
</script>

<script lang="ts">
  import {
    AGENT_APPROVAL_PARTS,
    agentApprovalStatusLabel,
    agentApprovalToneLabel,
    classes,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";
  import { useDefaults } from "./defaults.svelte.ts";
  import { useLabels } from "./labels.svelte.ts";

  let {
    title,
    description,
    tone: ownTone,
    status = "pending",
    details,
    approveLabel,
    rejectLabel,
    editLabel,
    onApprove,
    onReject,
    onEdit,
    class: className,
    style,
    ...rest
  }: AgentApprovalProps = $props();

  const defaults = useDefaults("AgentApproval");
  const labels = useLabels();
  const tone = $derived(ownTone ?? defaults().tone ?? "medium");
</script>

<div
  {...rootAttributes(rest)}
  role="region"
  aria-label={title}
  class={classes(rootPart("AgentApproval"), className)}
  {style}
  data-tone={tone}
  data-status={status}
>
  <div class={AGENT_APPROVAL_PARTS.header}>
    <div class={AGENT_APPROVAL_PARTS.titleGroup}>
      <p class={AGENT_APPROVAL_PARTS.title}>{title}</p>
      <span class={AGENT_APPROVAL_PARTS.risk}>{agentApprovalToneLabel(tone, labels())}</span>
    </div>
    {#if status !== "pending"}
      <span role="status" class={AGENT_APPROVAL_PARTS.status}>
        {agentApprovalStatusLabel(status, labels())}
      </span>
    {/if}
  </div>
  {#if description}
    <p class={AGENT_APPROVAL_PARTS.description}>{description}</p>
  {/if}
  {#if details}
    <pre class={AGENT_APPROVAL_PARTS.details}>{details}</pre>
  {/if}
  {#if status === "pending"}
    <div class={AGENT_APPROVAL_PARTS.actions}>
      <button type="button" class={AGENT_APPROVAL_PARTS.approve} onclick={() => onApprove?.()}>
        {approveLabel ?? labels().approve}
      </button>
      <button type="button" class={AGENT_APPROVAL_PARTS.reject} onclick={() => onReject?.()}>
        {rejectLabel ?? labels().reject}
      </button>
      {#if onEdit}
        <button type="button" class={AGENT_APPROVAL_PARTS.edit} onclick={() => onEdit()}>
          {editLabel ?? labels().edit}
        </button>
      {/if}
    </div>
  {/if}
</div>
