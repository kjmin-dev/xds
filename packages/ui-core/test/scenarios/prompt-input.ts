import { builder, type Screen } from "../../src/preview/model.ts";
import { keep } from "./keep.ts";

/** A composer the screen keeps the text of, and one whose owner takes no text. */
export function promptInput(): Screen {
  const { ui, el, screen } = builder<{
    prompt: string;
    submitted: string;
    triggered: string;
    removed: string;
    model: string;
    streaming: boolean;
  }>();
  return screen(
    { prompt: "", submitted: "", triggered: "", removed: "", model: "fast", streaming: false },
    [
      ui.PromptInput({
        label: "Ask agent",
        value: ({ prompt }) => prompt,
        models: [
          { value: "fast", label: "Fast" },
          { value: "deep", label: "Deep" },
        ],
        model: ({ model }) => model,
        attachments: [{ id: "a1", label: "notes.md" }],
        onChange: (_, prompt) => ({ prompt }),
        onModelChange: (_, model) => ({ model }),
        onSubmit: (_, submitted) => ({ submitted, prompt: "" }),
        onRemoveAttachment: (_, removed) => ({ removed }),
        onTrigger: ({ triggered }, trigger, query) => ({
          triggered: `${triggered} ${trigger}:${query}`,
        }),
      }),
      el("output", { "aria-label": "Prompt" }, ({ prompt }) => prompt),
      el("output", { "aria-label": "Submitted" }, ({ submitted }) => submitted),
      el("output", { "aria-label": "Triggered" }, ({ triggered }) => triggered),
      el("output", { "aria-label": "Removed" }, ({ removed }) => removed),
      ui.PromptInput({
        label: "Kept",
        value: "As it is",
        onChange: keep,
        models: [
          { value: "small", label: "Small" },
          { value: "large", label: "Large" },
        ],
        model: "large",
        onModelChange: keep,
      }),
      ui.PromptInput({
        label: "Answered",
        value: ({ streaming, submitted }) => (streaming || submitted ? "" : "Hello"),
        streaming: ({ streaming }) => streaming,
        submitLabel: "Ask",
        onSubmit: (_, submitted) => ({ submitted, streaming: true }),
        onStop: () => ({ streaming: false }),
      }),
    ],
  );
}
