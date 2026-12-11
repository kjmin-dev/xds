import { Menu } from "@acme/ui";
import { glyph, child, type View } from "./helpers.tsx";

export const view: View<"Menu"> = ({ props, buildChild }) => (
  <Menu
    trigger={child(buildChild, props.trigger)}
    label={props.label ?? ""}
    align={props.align}
    triggerMode={props.triggerMode}
    items={(props.items ?? []).map((item) =>
      item.separator
        ? "separator"
        : {
            label: item.label ?? "",
            icon: glyph(item.icon),
            onSelect: () => void item.onSelect?.(),
            shortcut: item.shortcut,
            danger: item.danger,
            disabled: item.disabled,
            selected: item.selected,
          },
    )}
  />
);
