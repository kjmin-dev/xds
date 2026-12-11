import { Tooltip } from "@acme/ui";
import { child, type View } from "./helpers.tsx";

export const view: View<"Tooltip"> = ({ props, buildChild, resolve }) => (
  <Tooltip
    label={props.label ?? ""}
    shortcut={props.shortcut}
    placement={props.placement}
    variant={resolve.tooltipVariant(props.variant)}
  >
    {child(buildChild, props.children)}
  </Tooltip>
);
