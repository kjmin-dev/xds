import type { Component } from "../components.ts";

export const PromptInputPage: Component = {
  name: "PromptInput",
  slug: "prompt-input",
  summary:
    "Transport-agnostic chat composer supporting multiline input, attachments, model selection, mention/slash trigger callbacks, and submit/stop toggle.",
  guidance: [
    "Set `streaming={true}` while a response is generating so the submit action swaps to a stop button.",
    "The field grows with its text from two lines to eight, then scrolls. Enter submits and Shift+Enter starts a line; on a touch screen Enter starts a line and the button submits.",
    "Use `onTrigger` to detect `@` mentions or `/` commands without coupling to a specific autocomplete backend.",
  ],
  example:
    'import { PromptInput } from "@acme/ui";\n\n<PromptInput\n  label="Message assistant"\n  value={prompt}\n  placeholder="Ask a follow-up…"\n  onChange={setPrompt}\n  onSubmit={send}\n/>',
  exampleLanguage: "tsx",
  props: [
    { name: "label", type: "string", description: "Required. Accessible label for the input." },
    { name: "value", type: "string", description: "Required. Controlled composer text." },
    { name: "placeholder", type: "string", description: "Placeholder text." },
    { name: "disabled", type: "boolean", description: "Disables input and composer actions." },
    { name: "streaming", type: "boolean", description: "Switches submit button to stop." },
    { name: "models", type: "PromptOption[]", description: "Selectable model options." },
    { name: "model", type: "string", description: "Selected model value." },
    {
      name: "attachments",
      type: "PromptAttachment[]",
      description: "Attached file or context pills: `id` and `label`.",
    },
    { name: "submitLabel", type: "string", description: "Overrides `Labels.send`." },
    { name: "stopLabel", type: "string", description: "Overrides `Labels.stop`." },
    { name: "attachLabel", type: "string", description: "Overrides `Labels.attach`." },
    { name: "onChange", type: "(value: string) => void", description: "Called when text changes." },
    { name: "onSubmit", type: "(value: string) => void", description: "Called on submit." },
    { name: "onStop", type: "() => void", description: "Called when stop is pressed." },
    {
      name: "onModelChange",
      type: "(model: string) => void",
      description: "Model selector handler.",
    },
    { name: "onAttach", type: "() => void", description: "Attachment button handler." },
    {
      name: "onRemoveAttachment",
      type: "(id: string) => void",
      description: "Removes an attachment.",
    },
    {
      name: "onTrigger",
      type: "(trigger: string, query: string) => void",
      description:
        "Called as an `@` or `/` word is typed before the caret, with what follows the sign.",
    },
  ],
  demo: "web",
  preview: "PromptInput",
};
