export type ReasoningStepStatus = "pending" | "running" | "done";

export type ReasoningStep = {
  id: string;
  text: string;
  status?: ReasoningStepStatus;
};

export type ReasoningBaseProps = {
  steps: readonly ReasoningStep[];
  title?: string;
  summary?: string;
  streaming?: boolean;
  durationMs?: number;
  open?: boolean;
  defaultOpen?: boolean;
};

export const REASONING_PARTS = {
  root: "acme-reasoning",
  trigger: "acme-reasoning__trigger",
  header: "acme-reasoning__header",
  icon: "acme-reasoning__icon",
  title: "acme-reasoning__title",
  summary: "acme-reasoning__summary",
  duration: "acme-reasoning__duration",
  chevron: "acme-reasoning__chevron",
  panel: "acme-reasoning__panel",
  list: "acme-reasoning__list",
  step: "acme-reasoning__step",
  stepDot: "acme-reasoning__step-dot",
  stepText: "acme-reasoning__step-text",
} as const;

export function formatDurationMs(durationMs: number): string {
  if (durationMs < 1000) return `${Math.round(durationMs)}ms`;
  return `${(durationMs / 1000).toFixed(1)}s`;
}
