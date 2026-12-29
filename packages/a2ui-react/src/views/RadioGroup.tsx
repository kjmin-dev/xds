import { RadioGroup } from "@acme/ui";
import { fieldError, items, type View } from "./helpers.tsx";

export const view: View<"RadioGroup"> = ({ props }) => (
  <RadioGroup
    label={props.label ?? ""}
    options={items(props.options).map((option) => ({
      value: option.value ?? "",
      label: option.label ?? "",
      description: option.description,
      disabled: option.disabled,
    }))}
    value={props.value}
    onChange={props.setValue}
    error={fieldError(props)}
    disabled={props.disabled}
  />
);
