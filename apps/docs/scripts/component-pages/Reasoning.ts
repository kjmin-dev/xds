import type { Component } from "../components.ts";

export const ReasoningPage: Component = {
  name: "Reasoning",
  slug: "reasoning",
  summary:
    "Collapsible chain-of-thought disclosure displaying streaming or completed reasoning steps and elapsed duration.",
  guidance: [
    "Keep reasoning collapsed by default once completed so the final answer stays scannable.",
    "Set `streaming={true}` while the model is thinking: the header counts the seconds, and keeps the last when it ends. Give `durationMs` to show a time of your own.",
  ],
  example:
    'import { Reasoning } from "@acme/ui";\n\n<Reasoning\n  summary="2 steps"\n  durationMs={1240}\n  steps={[\n    { id: "1", label: "Inspect token contract", status: "done" },\n    { id: "2", label: "Validate contrast ratios", status: "done" },\n  ]}\n/>',
  exampleLanguage: "tsx",
  props: [
    {
      name: "steps",
      type: "ReasoningStep[]",
      description: "Required. Ordered steps: `id`, `label`, `detail` and `status`.",
    },
    { name: "title", type: "string", description: "Header title. Defaults to `Labels.reasoning`." },
    { name: "summary", type: "string", description: "Compact secondary summary in the header." },
    { name: "streaming", type: "boolean", description: "Still thinking: counts the seconds." },
    { name: "durationMs", type: "number", description: "How long it took, in place of its count." },
    { name: "open", type: "boolean", description: "Controlled disclosure state." },
    { name: "defaultOpen", type: "boolean", description: "Initial uncontrolled state." },
    {
      name: "onOpenChange",
      type: "(open: boolean) => void",
      description: "Disclosure toggle handler.",
    },
  ],
  demo: "web",
  preview: "Reasoning",
};
