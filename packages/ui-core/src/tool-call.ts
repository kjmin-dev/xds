import type { ComponentLabels } from "./labels.ts";

export type ToolCallStatus = "pending" | "running" | "success" | "error";

export type ToolCallBaseProps = {
  name: string;
  status: ToolCallStatus;
  input?: string;
  output?: string;
  durationMs?: number;
  open?: boolean;
  defaultOpen?: boolean;
};

export const TOOL_CALL_PARTS = {
  root: "acme-tool-call",
  trigger: "acme-tool-call__trigger",
  header: "acme-tool-call__header",
  status: "acme-tool-call__status",
  name: "acme-tool-call__name",
  meta: "acme-tool-call__meta",
  duration: "acme-tool-call__duration",
  chevron: "acme-tool-call__chevron",
  panel: "acme-tool-call__panel",
  section: "acme-tool-call__section",
  sectionLabel: "acme-tool-call__section-label",
  code: "acme-tool-call__code",
} as const;

const STATUS_LABEL = {
  pending: "statusPending",
  running: "statusRunning",
  success: "statusSuccess",
  error: "statusError",
} as const satisfies Record<ToolCallStatus, keyof ComponentLabels>;

/** The name of a status, among the labels. */
export function toolCallStatusLabel(
  status: ToolCallStatus,
  labels: Pick<ComponentLabels, (typeof STATUS_LABEL)[ToolCallStatus]>,
): string {
  return labels[STATUS_LABEL[status]];
}

export function formatToolDurationMs(durationMs: number): string {
  if (durationMs < 1000) return `${Math.round(durationMs)}ms`;
  return `${(durationMs / 1000).toFixed(1)}s`;
}
