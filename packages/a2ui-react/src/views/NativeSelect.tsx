import { NativeSelect } from "@acme/ui";
import { given, items, type View } from "./helpers.tsx";

export const view: View<"NativeSelect"> = ({ props }) => (
  <NativeSelect
    label={props.label ?? ""}
    options={items(props.options).map((option) => ({
      value: option.value ?? "",
      label: option.label ?? "",
      disabled: option.disabled,
    }))}
    {...given({ value: props.value })}
    placeholder={props.placeholder}
    size={props.size}
    disabled={props.disabled}
    error={props.error}
    onChange={(next) => {
      props.setValue(next);
      void props.onChange?.();
    }}
  />
);
