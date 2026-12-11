import { CountBadge } from "@acme/ui";
import { child, type View } from "./helpers.tsx";

export const view: View<"CountBadge"> = ({ props, buildChild }) => (
  <CountBadge count={props.count ?? 0} max={props.max} label={props.label}>
    {child(buildChild, props.children)}
  </CountBadge>
);
