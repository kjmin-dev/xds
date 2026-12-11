import { Button } from "@acme/ui";
import { glyph, blocked, toggle, type View } from "./helpers.tsx";

export const view: View<"Button"> = ({ props, resolve }) => (
  <Button
    variant={resolve.buttonVariant(props.variant)}
    size={props.size}
    iconStart={glyph(props.iconStart)}
    iconEnd={glyph(props.iconEnd)}
    disabled={blocked(props)}
    loading={props.loading}
    fullWidth={props.fullWidth}
    selected={props.selected}
    onPress={toggle(props)}
  >
    {props.label}
  </Button>
);
