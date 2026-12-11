import { Fieldset } from "@acme/ui";
import { children, type View } from "./helpers.tsx";

export const view: View<"Fieldset"> = ({ props, buildChild }) => (
  <Fieldset
    legend={props.legend ?? ""}
    description={props.description}
    error={props.error}
    disabled={props.disabled}
  >
    {children(buildChild, props.children)}
  </Fieldset>
);
