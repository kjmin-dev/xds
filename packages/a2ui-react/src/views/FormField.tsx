import { FormField } from "@acme/ui";
import { children, type View } from "./helpers.tsx";

export const view: View<"FormField"> = ({ props, buildChild }) => (
  <FormField
    label={props.label ?? ""}
    description={props.description}
    error={props.error}
    required={props.required}
    disabled={props.disabled}
  >
    {children(buildChild, props.children)}
  </FormField>
);
