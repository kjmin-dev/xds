import { Stack } from "@acme/ui";
import { children, type View } from "./helpers.tsx";

export const view: View<"Stack"> = ({ props, buildChild }) => (
  <Stack
    layout={props.layout}
    gap={props.gap}
    align={props.align}
    justify={props.justify}
    wrap={props.wrap}
  >
    {children(buildChild, props.children)}
  </Stack>
);
