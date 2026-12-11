import { CheckboxGroup } from "@acme/ui";
import { fieldError, type View } from "./helpers.tsx";

export const view: View<"CheckboxGroup"> = ({ props }) => (
  <CheckboxGroup
    label={props.label ?? ""}
    options={(props.options ?? []).map((item) => ({
      value: item.value ?? "",
      label: item.label ?? "",
      description: item.description,
      disabled: item.disabled,
    }))}
    values={props.values ?? []}
    onValuesChange={props.setValues}
    description={props.description}
    error={fieldError(props)}
    disabled={props.disabled}
  />
);
