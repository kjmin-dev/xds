import { Spoiler } from "@acme/ui";
import { children, given, type View } from "./helpers.tsx";

export const view: View<"Spoiler"> = ({ props, buildChild }) => (
  <Spoiler
    label={props.label ?? ""}
    maxLines={props.maxLines}
    {...given({ expanded: props.expanded })}
    defaultExpanded={props.defaultExpanded}
    expandLabel={props.expandLabel}
    collapseLabel={props.collapseLabel}
    onExpandedChange={(next) => {
      props.setExpanded(next);
      void props.onExpandedChange?.();
    }}
  >
    {children(buildChild, props.children)}
  </Spoiler>
);
