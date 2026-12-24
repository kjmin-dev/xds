import { CheckboxGroup } from "@acme/ui";
import { fieldError, items, texts, type View } from "./helpers.tsx";

export const view: View<"CheckboxGroup"> = ({ props }) => (
  <CheckboxGroup
    label={props.label ?? ""}
    options={items(props.options).map((item) => ({
      value: item.value ?? "",
      label: item.label ?? "",
      description: item.description,
      disabled: item.disabled,
    }))}
    values={texts(props.values)}
    onValuesChange={props.setValues}
    description={props.description}
    error={fieldError(props)}
    disabled={props.disabled}
  />
);
