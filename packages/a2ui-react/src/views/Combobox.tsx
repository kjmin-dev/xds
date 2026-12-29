import { Combobox } from "@acme/ui";
import { choice, fieldError, givenText, givenTexts, items, report, type View } from "./helpers.tsx";

export const view: View<"Combobox"> = ({ props }) => (
  <Combobox
    label={props.label ?? ""}
    options={items(props.options).map((option) => ({
      value: String(option.value ?? ""),
      label: String(option.label ?? ""),
      description: option.description,
      disabled: option.disabled,
      group: givenText(option.group),
    }))}
    value={choice(props.value, props.options)}
    onChange={props.setValue}
    multiple={props.multiple}
    values={givenTexts(props.values)}
    onValuesChange={props.setValues}
    placeholder={props.placeholder}
    description={props.description}
    error={fieldError(props)}
    emptyLabel={props.emptyLabel}
    disabled={props.disabled}
    clearable={props.clearable}
    onClear={() => (props.multiple ? props.setValues([]) : props.setValue(""))}
    // The row that creates an option is there only where that says something to the agent.
    onCreate={props.onCreate && report(props.setNewOption, props.onCreate)}
  />
);
