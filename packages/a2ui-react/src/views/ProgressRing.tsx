import { ProgressRing } from "@acme/ui";
import { type View } from "./helpers.tsx";

export const view: View<"ProgressRing"> = ({ props }) => (
  <ProgressRing
    value={props.value ?? 0}
    label={props.label ?? ""}
    size={props.size}
    showValue={props.showValue}
  />
);
