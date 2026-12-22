export type PromptOption = {
  value: string;
  label: string;
};

export type PromptAttachment = {
  id: string;
  label: string;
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
  attachmentLabel: "acme-prompt-input__attachment-label",
  attachmentRemove: "acme-prompt-input__attachment-remove",
  field: "acme-prompt-input__field",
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

type EnterKey = {
  readonly key: string;
  readonly shiftKey: boolean;
  readonly isComposing: boolean;
  readonly keyCode: number;
};

/**
 * Whether a key pressed in the field submits: Enter, with a mouse or a trackpad at hand. On a
 * touch screen's keyboard, which has no Shift+Enter, Enter starts a line and the button submits.
 */
export function submitsPrompt({ key, shiftKey, isComposing, keyCode }: EnterKey): boolean {
  if (key !== "Enter" || shiftKey) return false;
  // Enter that ends an input method's composition is the input method's. Safari ends the
  // composition before it sends the key, and marks the key with this code alone.
  if (isComposing || keyCode === 229) return false;
  return globalThis.matchMedia?.("(any-pointer: fine)").matches !== false;
}
