import { StatusDot } from "@acme/ui";
import type { View } from "./helpers.tsx";

export const view: View<"StatusDot"> = ({ props }) => (
  <StatusDot tone={props.tone} size={props.size} pulse={props.pulse} label={props.label} />
);
