import { Pagination } from "@acme/ui";
import { type View } from "./helpers.tsx";

export const view: View<"Pagination"> = ({ props }) => (
  <Pagination
    count={props.count ?? 1}
    value={props.value ?? 1}
    onChange={props.setValue}
    label={props.label}
    previousLabel={props.previousLabel}
    nextLabel={props.nextLabel}
  />
);
