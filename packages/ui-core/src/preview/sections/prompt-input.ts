import type { PromptAttachment, PromptOption } from "../../prompt-input.ts";
import { el, keep, ui } from "../kit.ts";

const MODELS: readonly PromptOption[] = [
  { value: "acme-fast", label: "Acme Fast" },
  { value: "acme-pro", label: "Acme Pro" },
];

const ATTACHMENTS: readonly PromptAttachment[] = [{ id: "a1", label: "tokens.json" }];

export const promptInput = () => [
  el(
    "div",
    { class: "flex max-w-2xl flex-col gap-3" },
    ui.PromptInput({
      label: "Prompt",
      value: ({ promptDraft }) => promptDraft,
      placeholder: "Ask anything… Type @ or / for tools",
      models: MODELS,
      model: ({ promptModel }) => promptModel,
      attachments: ATTACHMENTS,
      onChange: (_, promptDraft) => ({ promptDraft }),
      onModelChange: (_, promptModel) => ({ promptModel }),
      onSubmit: () => ({ promptDraft: "" }),
      onAttach: keep,
      onRemoveAttachment: keep,
    }),
    // As tall as its text, up to eight lines.
    ui.PromptInput({
      label: "Follow-up",
      value: "Compare the two migrations.\n\nList what each one locks,\nand for how long.",
      streaming: true,
      onChange: keep,
      onStop: keep,
    }),
    ui.PromptInput({ label: "Closed", value: "", placeholder: "Read only", disabled: true }),
  ),
];
