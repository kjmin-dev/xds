import { Chip } from "@acme/ui";
import { glyph, toggle, type View } from "./helpers.tsx";

export const view: View<"Chip"> = ({ props, resolve }) => (
  <Chip
    label={props.label ?? ""}
    iconStart={glyph(props.iconStart)}
    selected={props.selected}
    disabled={props.disabled}
    variant={resolve.chipVariant(props.variant)}
    onPress={toggle(props)}
  />
);
