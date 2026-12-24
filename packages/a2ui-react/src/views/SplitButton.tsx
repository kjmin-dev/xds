import { SplitButton } from "@acme/ui";
import { items, report, send, type View } from "./helpers.tsx";

export const view: View<"SplitButton"> = ({ props }) => (
  <SplitButton
    label={props.label ?? ""}
    items={items(props.items).map((item, index) => ({
      id: item.id ?? String(index),
      label: item.label ?? "",
      disabled: item.disabled,
      danger: item.danger,
    }))}
    variant={props.variant}
    size={props.size}
    disabled={props.disabled}
    menuLabel={props.menuLabel}
    onPress={send(props.onPress)}
    onSelect={report(props.setChosenId, props.onSelect)}
  />
);
