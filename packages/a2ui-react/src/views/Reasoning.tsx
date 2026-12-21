import { Reasoning } from "@acme/ui";
import { items, type View } from "./helpers.tsx";

export const view: View<"Reasoning"> = ({ props }) => (
  <Reasoning
    steps={items(props.steps).map((step, i) => ({
      id: step.id ?? String(i),
      text: step.detail ? `${step.label ?? ""}: ${step.detail}` : (step.label ?? ""),
      status: step.status,
    }))}
    title={props.title}
    summary={props.summary}
    streaming={props.streaming}
    durationMs={props.durationMs}
    open={props.open}
    defaultOpen={props.defaultOpen}
    onOpenChange={props.onOpenChange ? () => void props.onOpenChange?.() : undefined}
  />
);
