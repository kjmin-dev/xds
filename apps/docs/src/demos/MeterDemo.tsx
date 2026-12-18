import { Meter } from "@acme/ui";

export function MeterDemo() {
  return (
    <Meter
      label="Storage used"
      value={72}
      min={0}
      max={100}
      low={30}
      high={80}
      optimum={20}
      valueLabel="72%"
    />
  );
}
