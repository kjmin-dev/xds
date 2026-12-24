import { Tabs } from "@acme/ui";
import { glyph, items, type View } from "./helpers.tsx";

export const view: View<"Tabs"> = ({ props }) => (
  <Tabs
    items={items(props.items).map((item) => ({
      value: item.value ?? "",
      label: item.label ?? "",
      icon: glyph(item.icon),
    }))}
    value={props.value ?? ""}
    onChange={props.setValue}
    label={props.label ?? ""}
    fullWidth={props.fullWidth}
  />
);
