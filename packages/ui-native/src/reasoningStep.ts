import type { ReasoningStep } from "./Reasoning.tsx";

/**
 * What a screen reader says of a step: its label, its status, which is otherwise only a mark and
 * its color, then its detail.
 */
export function reasoningStepLabel(
  { label, status = "done", detail }: Pick<ReasoningStep, "label" | "status" | "detail">,
  labels: { statusPending: string; statusRunning: string; statusSuccess: string },
): string {
  const said = {
    pending: labels.statusPending,
    running: labels.statusRunning,
    done: labels.statusSuccess,
  }[status];
  return [label, said, detail].filter(Boolean).join(", ");
}
