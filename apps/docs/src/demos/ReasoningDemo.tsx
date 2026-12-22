import { Reasoning } from "@acme/ui";

export function ReasoningDemo() {
  return (
    <div style={{ maxWidth: 460 }}>
      <Reasoning
        summary="2 steps"
        durationMs={1240}
        defaultOpen
        steps={[
          {
            id: "s1",
            text: "Inspect token contract — verified approval, diff, and message groups.",
            status: "done",
          },
          {
            id: "s2",
            text: "Run contrast checks — all pairings meet WCAG AA.",
            status: "done",
          },
        ]}
      />
    </div>
  );
}
