import { icons } from "@acme/tokens/icons-all";
import { Icon } from "@acme/ui";
import { type View } from "./helpers.tsx";

export const view: View<"Icon"> = ({ props }) =>
  props.name === undefined ? null : (
    <Icon icon={icons[props.name]} label={props.label} size={props.size} filled={props.filled} />
  );
