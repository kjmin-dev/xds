import { builder, type Screen } from "../../src/preview/model.ts";

/** One that says how long it took, and one that counts while it streams. */
export function reasoning(): Screen {
  const { ui, screen } = builder<{ streaming: boolean }>();
  return screen({ streaming: false }, [
    ui.Reasoning({
      title: "Thinking",
      durationMs: 500,
      steps: [
        { id: "s1", label: "Check constraints", detail: "Two foreign keys", status: "done" },
        { id: "s2", label: "Plan the batches", status: "running" },
      ],
    }),
    ui.Reasoning({
      title: "Counting",
      streaming: ({ streaming }) => streaming,
      steps: [],
    }),
    ui.Button({ onPress: ({ streaming }) => ({ streaming: !streaming }) }, "Stream"),
  ]);
}
