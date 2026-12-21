import type { Component } from "../components.ts";

export const ToolCallPage: Component = {
  name: "ToolCall",
  slug: "tool-call",
  summary:
    "Collapsible execution trace card showing a tool invocation name, status, duration, input payload, and output result.",
  guidance: [
    "Pair `status` (`pending`, `running`, `success`, `error`) with concise JSON or text `input`/`output` payloads.",
    "Leave `defaultOpen={false}` for completed tool calls so multi-step traces stay compact.",
  ],
  example:
    'import { ToolCall } from "@acme/ui";\n\n<ToolCall\n  name="run_contrast_check"\n  status="success"\n  input=\'{"mode":"all"}\'\n  output=\'{"passed":true}\'\n  durationMs={320}\n/>',
  exampleLanguage: "tsx",
  props: [
    { name: "name", type: "string", description: "Required. Tool identifier." },
    {
      name: "status",
      type: '"pending" | "running" | "success" | "error"',
      description: "Required. Execution state.",
    },
    { name: "input", type: "string", description: "Optional serialized input payload." },
    { name: "output", type: "string", description: "Optional serialized output payload." },
    { name: "durationMs", type: "number", description: "Execution duration in milliseconds." },
    { name: "open", type: "boolean", description: "Controlled disclosure state." },
    { name: "defaultOpen", type: "boolean", description: "Initial uncontrolled state." },
    {
      name: "onOpenChange",
      type: "(open: boolean) => void",
      description: "Disclosure toggle handler.",
    },
  ],
  demo: "web",
  preview: "AI & Agentic",
};
