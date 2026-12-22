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

export function toolCallStatusLabel(status: ToolCallStatus): string {
  if (status === "running") return "Running";
  if (status === "success") return "Success";
  if (status === "error") return "Error";
  return "Pending";
}

export function formatToolDurationMs(durationMs: number): string {
  if (durationMs < 1000) return `${Math.round(durationMs)}ms`;
  return `${(durationMs / 1000).toFixed(1)}s`;
}
