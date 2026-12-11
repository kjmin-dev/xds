import { ProgressBar } from "@acme/ui";
import { type View } from "./helpers.tsx";

export const view: View<"ProgressBar"> = ({ props }) => (
  <ProgressBar value={props.value ?? 0} label={props.label ?? ""} />
);
