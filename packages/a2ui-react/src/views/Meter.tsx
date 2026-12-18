import { Meter } from "@acme/ui";
import type { View } from "./helpers.tsx";

export const view: View<"Meter"> = ({ props }) => (
  <Meter
    value={props.value ?? 0}
    label={props.label ?? ""}
    min={props.min}
    max={props.max}
    low={props.low}
    high={props.high}
    optimum={props.optimum}
    valueLabel={props.valueLabel}
    tone={props.tone}
  />
);
