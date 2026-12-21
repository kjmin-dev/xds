export type PromptOption = {
  value: string;
  label: string;
};

export type PromptAttachment = {
  id: string;
  name: string;
};

export type PromptTriggerMatch = {
  trigger: "@" | "/";
  query: string;
};

export type PromptInputBaseProps = {
  label: string;
  value: string;
  placeholder?: string;
  disabled?: boolean;
  streaming?: boolean;
  models?: readonly PromptOption[];
  model?: string;
  attachments?: readonly PromptAttachment[];
  submitLabel?: string;
  stopLabel?: string;
  attachLabel?: string;
};

export const PROMPT_INPUT_PARTS = {
  root: "acme-prompt-input",
  attachments: "acme-prompt-input__attachments",
  attachment: "acme-prompt-input__attachment",
  attachmentName: "acme-prompt-input__attachment-name",
  attachmentRemove: "acme-prompt-input__attachment-remove",
  textarea: "acme-prompt-input__textarea",
  toolbar: "acme-prompt-input__toolbar",
  leading: "acme-prompt-input__leading",
  trailing: "acme-prompt-input__trailing",
  attach: "acme-prompt-input__attach",
  model: "acme-prompt-input__model",
  submit: "acme-prompt-input__submit",
  stop: "acme-prompt-input__stop",
} as const;

/** Detects an active `@` mention or `/` slash command token ending at `cursor`. */
export function detectPromptTrigger(value: string, cursor?: number): PromptTriggerMatch | null {
  const end = cursor === undefined ? value.length : Math.max(0, Math.min(cursor, value.length));
  const before = value.slice(0, end);
  const match = /(?:^|\s)([@/])([^\s]*)$/.exec(before);
  if (!match) return null;
  const trigger = match[1] as "@" | "/";
  const query = match[2] ?? "";
  return { trigger, query };
}

export function canSubmitPrompt(value: string, disabled?: boolean, streaming?: boolean): boolean {
  return !disabled && !streaming && value.trim().length > 0;
}

export function formatRemoveAttachmentLabel(template: string, name: string): string {
  return template.replace("{name}", name);
}
