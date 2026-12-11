import { icons } from "@acme/tokens/icons-all";
import { IconButton } from "@acme/ui";
import { blocked, toggle, type View } from "./helpers.tsx";

export const view: View<"IconButton"> = ({ props, resolve }) =>
  props.icon === undefined ? null : (
    <IconButton
      icon={icons[props.icon]}
      label={props.label ?? ""}
      variant={resolve.buttonVariant(props.variant)}
      size={props.size}
      selected={props.selected}
      disabled={blocked(props)}
      loading={props.loading}
      onPress={toggle(props)}
    />
  );
