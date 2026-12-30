import type { ComponentLabels } from "./labels.ts";

export type MessageRole = "user" | "assistant" | "system";

export type MessageFeedback = "up" | "down";

export type MessageBaseProps = {
  role: MessageRole;
  content: string;
  /**
   * Draws `content` as Markdown: headings, lists, quotes, code, tables, links and emphasis. HTML in
   * it stays text, a picture is a link to it, and only `http`, `https` and `mailto` addresses open.
   */
  markdown?: boolean;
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
  markdown: "acme-message__markdown",
  heading: "acme-message__heading",
  list: "acme-message__list",
  item: "acme-message__item",
  quote: "acme-message__quote",
  rule: "acme-message__rule",
  inlineCode: "acme-message__inline-code",
  link: "acme-message__link",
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
