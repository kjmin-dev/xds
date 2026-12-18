import { ButtonGroup } from "@acme/ui";
import { children, type View } from "./helpers.tsx";

export const view: View<"ButtonGroup"> = ({ props, buildChild }) => (
  <ButtonGroup label={props.label} orientation={props.orientation} attached={props.attached}>
    {children(buildChild, props.children)}
  </ButtonGroup>
);
