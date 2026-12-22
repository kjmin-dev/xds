import { AspectRatio } from "@acme/ui";
import { children, type View } from "./helpers.tsx";

export const view: View<"AspectRatio"> = ({ props, buildChild }) => (
  <AspectRatio ratio={props.ratio}>{children(buildChild, props.children)}</AspectRatio>
);
