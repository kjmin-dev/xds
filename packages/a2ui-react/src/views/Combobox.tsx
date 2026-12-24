import { Combobox } from "@acme/ui";
import { fieldError, givenTexts, items, type View } from "./helpers.tsx";

export const view: View<"Combobox"> = ({ props }) => (
  <Combobox
    label={props.label ?? ""}
    options={items(props.options).map((option) => ({
      value: String(option.value ?? ""),
      label: String(option.label ?? ""),
      description: option.description,
    }))}
    value={props.value}
    onChange={props.setValue}
    multiple={props.multiple}
    values={givenTexts(props.values)}
    onValuesChange={props.setValues}
    placeholder={props.placeholder}
    description={props.description}
    error={fieldError(props)}
    emptyLabel={props.emptyLabel}
    disabled={props.disabled}
  />
);
