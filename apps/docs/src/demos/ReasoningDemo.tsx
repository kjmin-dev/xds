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
            label: "Inspect token contract",
            detail: "Approval, diff, and message groups",
            status: "done",
          },
          {
            id: "s2",
            label: "Run contrast checks",
            detail: "All pairings meet WCAG AA",
            status: "done",
          },
        ]}
      />
    </div>
  );
}
