import { Select } from "@acme/ui";
import { fieldError, type View } from "./helpers.tsx";

export const view: View<"Select"> = ({ props }) => (
  <Select
    label={props.label ?? ""}
    options={(props.options ?? []).map((option) => ({
      value: option.value ?? "",
      label: option.label ?? "",
      description: option.description,
    }))}
    value={props.value}
    onChange={props.setValue}
    multiple={props.multiple}
    values={props.values}
    onValuesChange={props.setValues}
    placeholder={props.placeholder}
    description={props.description}
    error={fieldError(props)}
    disabled={props.disabled}
  />
);
