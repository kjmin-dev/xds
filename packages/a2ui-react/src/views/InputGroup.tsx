import { InputGroup } from "@acme/ui";
import { children, type View } from "./helpers.tsx";

export const view: View<"InputGroup"> = ({ props, buildChild }) => (
  <InputGroup
    startAddon={props.startAddon}
    endAddon={props.endAddon}
    disabled={props.disabled}
    invalid={props.invalid}
  >
    {children(buildChild, props.children)}
  </InputGroup>
);
