import { Steps } from "@acme/ui";
import { items, type View } from "./helpers.tsx";

export const view: View<"Steps"> = ({ props }) => (
  <Steps
    label={props.label ?? ""}
    steps={items(props.steps).map((item) => ({
      value: item.value ?? "",
      label: item.label ?? "",
      description: item.description,
      completed: item.completed,
      disabled: item.disabled,
      error: item.error,
    }))}
    value={props.value ?? null}
    onChange={props.setValue}
    layout={props.layout}
    completedLabel={props.completedLabel}
  />
);
