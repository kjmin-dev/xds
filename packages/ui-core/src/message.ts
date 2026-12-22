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

export function messageAuthorLabel(role: MessageRole, author?: string): string {
  if (author) return author;
  if (role === "user") return "User";
  if (role === "assistant") return "Assistant";
  return "System";
}

export function clampBranchIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  return Math.max(0, Math.min(count - 1, index));
}
