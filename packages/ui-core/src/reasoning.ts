import type { ComponentLabels } from "./labels.ts";

export type ReasoningStepStatus = "pending" | "running" | "done";

export type ReasoningStep = {
  id: string;
  label: string;
  /** What the step found or did, under its label. */
  detail?: string;
  status?: ReasoningStepStatus;
};

export type ReasoningBaseProps = {
  steps: readonly ReasoningStep[];
  title?: string;
  summary?: string;
  /** Still thinking. Without `durationMs` it counts the seconds since this became true. */
  streaming?: boolean;
  /** How long it took, in milliseconds, in place of its own count. */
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
  stepDetail: "acme-reasoning__step-detail",
} as const;

export function formatDurationMs(durationMs: number): string {
  if (durationMs < 1000) return `${Math.round(durationMs)}ms`;
  return `${(durationMs / 1000).toFixed(1)}s`;
}

const STATUS_LABEL = {
  pending: "statusPending",
  running: "statusRunning",
  done: "statusSuccess",
} as const satisfies Record<ReasoningStepStatus, keyof ComponentLabels>;

/** What a step's mark says to assistive technology, among the labels. */
export function reasoningStatusLabel(
  status: ReasoningStepStatus,
  labels: Pick<ComponentLabels, (typeof STATUS_LABEL)[ReasoningStepStatus]>,
): string {
  return labels[STATUS_LABEL[status]];
}

/** What Reasoning says of its time: what the app gives, or the seconds it counted, if any. */
export function reasoningDuration(
  durationMs: number | undefined,
  seconds: number | undefined,
): string | undefined {
  if (durationMs !== undefined) return formatDurationMs(durationMs);
  return seconds === undefined ? undefined : `${seconds}s`;
}

/**
 * Counts whole seconds from now and reports each as it completes, up to the call of the function
 * it returns. Each wait is for the rest of the second by the clock, so a timer that a browser
 * holds back, as in a tab in the background, does not put the count behind.
 */
export function countSeconds(report: (seconds: number) => void): () => void {
  const began = Date.now();
  let timer: ReturnType<typeof setTimeout>;
  const next = () => {
    const wait = 1000 - ((Date.now() - began) % 1000);
    timer = setTimeout(() => {
      report(Math.floor((Date.now() - began) / 1000));
      next();
    }, wait);
  };
  report(0);
  next();
  return () => clearTimeout(timer);
}
