import { el, ui } from "../kit.ts";

export const toolCall = () => [
  el(
    "div",
    { class: "flex max-w-2xl flex-col gap-3" },
    ui.ToolCall({
      name: "run_tests",
      status: "success",
      durationMs: 840,
      input: '{"filter":"@acme/ui-core"}',
      output: "14 passed",
      defaultOpen: true,
    }),
    ui.ToolCall({ name: "deploy_preview", status: "running", input: '{"app":"web"}' }),
    ui.ToolCall({
      name: "read_metrics",
      status: "error",
      durationMs: 3200,
      output: "Timed out after 3 s",
    }),
    ui.ToolCall({ name: "notify_channel", status: "pending" }),
  ),
];
