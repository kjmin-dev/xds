import { SegmentedControl } from "@acme/ui";
import { items, type View } from "./helpers.tsx";

export const view: View<"SegmentedControl"> = ({ props }) => (
  <SegmentedControl
    options={items(props.options).map((option) => ({
      value: option.value ?? "",
      label: option.label ?? "",
    }))}
    value={props.value ?? ""}
    onChange={props.setValue}
    aria-label={props.label ?? ""}
    fullWidth={props.fullWidth}
  />
);
