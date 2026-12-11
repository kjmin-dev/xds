import { ChipBar } from "@acme/ui";
import { children, type View } from "./helpers.tsx";

export const view: View<"ChipBar"> = ({ props, buildChild }) => (
  <ChipBar label={props.label ?? ""}>{children(buildChild, props.children)}</ChipBar>
);
