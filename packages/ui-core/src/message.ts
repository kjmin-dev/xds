import type { ComponentLabels } from "./labels.ts";

export type MessageRole = "user" | "assistant" | "system";

export type MessageFeedback = "up" | "down";

export type MessageBaseProps = {
  role: MessageRole;
  content: string;
  author?: string;
  timestamp?: string;
  streaming?: boolean;
  branchIndex?: number;
  branchCount?: number;
  feedback?: MessageFeedback;
};

export const MESSAGE_PARTS = {
  root: "acme-message",
  header: "acme-message__header",
  author: "acme-message__author",
  timestamp: "acme-message__timestamp",
  body: "acme-message__body",
  content: "acme-message__content",
  cursor: "acme-message__cursor",
  extra: "acme-message__extra",
  footer: "acme-message__footer",
  branches: "acme-message__branches",
  branchLabel: "acme-message__branch-label",
  actions: "acme-message__actions",
  action: "acme-message__action",
} as const;

/** Who a message is from: its author, or what the labels call its role. */
export function messageAuthorLabel(
  role: MessageRole,
  author: string | undefined,
  labels: Pick<ComponentLabels, MessageRole>,
): string {
  return author || labels[role];
}

/** Says which branch is shown, where the page has `2 / 3`: the `stepProgress` label, filled in. */
export function messageBranchLabel(template: string, index: number, count: number): string {
  return template.replace("{index}", String(index + 1)).replace("{length}", String(count));
}

export function clampBranchIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  return Math.max(0, Math.min(count - 1, index));
}
