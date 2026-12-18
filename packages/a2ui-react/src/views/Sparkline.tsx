import { Sparkline } from "@acme/ui";
import type { View } from "./helpers.tsx";

export const view: View<"Sparkline"> = ({ props }) => (
  <Sparkline
    data={props.data ?? []}
    label={props.label ?? ""}
    variant={props.variant}
    tone={props.tone}
    width={props.width}
    height={props.height}
  />
);
