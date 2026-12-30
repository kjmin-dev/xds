import { ProgressBar } from "@acme/ui";
import { type View } from "./helpers.tsx";

export const view: View<"ProgressBar"> = ({ props }) => (
  <ProgressBar value={props.value} label={props.label ?? ""} />
);
