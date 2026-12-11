import { icons } from "@acme/tokens/icons-all";
import { EmptyState } from "@acme/ui";
import { child, type View } from "./helpers.tsx";

export const view: View<"EmptyState"> = ({ props, buildChild }) =>
  props.icon === undefined ? null : (
    <EmptyState
      icon={icons[props.icon]}
      title={props.title ?? ""}
      description={props.description}
      action={child(buildChild, props.action)}
    />
  );
