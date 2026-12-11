import { ToggleGroup } from "@acme/ui";
import { glyph, type View } from "./helpers.tsx";

export const view: View<"ToggleGroup"> = ({ props }) => (
  <ToggleGroup
    label={props.label ?? ""}
    options={(props.options ?? []).map((option) => ({
      value: option.value ?? "",
      label: option.label ?? "",
      icon: glyph(option.icon),
      iconOnly: option.iconOnly,
      disabled: option.disabled,
    }))}
    values={props.values ?? []}
    onValuesChange={props.setValues}
    multiple={props.multiple}
    size={props.size}
    disabled={props.disabled}
  />
);
