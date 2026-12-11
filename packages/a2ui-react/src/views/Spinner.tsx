import { Spinner } from "@acme/ui";
import { type View } from "./helpers.tsx";

export const view: View<"Spinner"> = ({ props }) => (
  <Spinner size={props.size} label={props.label} />
);
