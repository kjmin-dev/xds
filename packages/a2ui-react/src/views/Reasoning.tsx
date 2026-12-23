import { Reasoning } from "@acme/ui";
import { given, items, type View } from "./helpers.tsx";

export const view: View<"Reasoning"> = ({ props }) => (
  <Reasoning
    steps={items(props.steps).map((step, i) => ({
      id: step.id ?? String(i),
      label: step.label ?? "",
      detail: step.detail,
      status: step.status,
    }))}
    title={props.title}
    summary={props.summary}
    streaming={props.streaming}
    durationMs={props.durationMs}
    {...given({ open: props.open })}
    defaultOpen={props.defaultOpen}
    onOpenChange={props.onOpenChange ? () => void props.onOpenChange?.() : undefined}
  />
);
