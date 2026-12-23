import { el, ui } from "../kit.ts";

export const reasoning = () => [
  el(
    "div",
    { class: "flex max-w-2xl flex-col gap-3" },
    ui.Reasoning({
      summary: "3 steps",
      durationMs: 1420,
      defaultOpen: true,
      steps: [
        {
          id: "read",
          label: "Inspect design tokens and component contract",
          detail: "design/components.json",
          status: "done",
        },
        { id: "draw", label: "Generate accessible web primitives", status: "running" },
        { id: "compare", label: "Verify parity across frameworks", status: "pending" },
      ],
    }),
    // Without `durationMs` it counts the seconds while it streams, and keeps the last.
    ui.Reasoning({
      title: "Thinking",
      streaming: (state) => state.thinking,
      steps: [{ id: "plan", label: "Plan the change" }],
    }),
    el(
      "div",
      {},
      ui.Button(
        { size: "sm", onPress: ({ thinking }) => ({ thinking: !thinking }) },
        ({ thinking }) => (thinking ? "Stop thinking" : "Start thinking"),
      ),
    ),
  ),
];
