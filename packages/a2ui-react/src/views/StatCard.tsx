import { StatCard } from "@acme/ui";
import type { View } from "./helpers.tsx";

export const view: View<"StatCard"> = ({ props }) => (
  <StatCard
    label={props.label ?? ""}
    value={props.value ?? ""}
    delta={props.delta}
    deltaTone={props.deltaTone}
    description={props.description}
    sparkline={props.sparkline}
  />
);
