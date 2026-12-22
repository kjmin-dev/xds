import { Toolbar } from "@acme/ui";
import { children, type View } from "./helpers.tsx";

export const view: View<"Toolbar"> = ({ props, buildChild }) => (
  <Toolbar label={props.label ?? ""} orientation={props.orientation}>
    {children(buildChild, props.children)}
  </Toolbar>
);
