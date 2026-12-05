import { NumberField } from "@acme/ui";
import { useState } from "react";
export function NumberFieldDemo() {
  const [value, setValue] = useState<number | null>(2);
  return (
    <div className="grid gap-6">
      <NumberField
        label="Quantity"
        value={value}
        onChange={setValue}
        min={0}
        max={10}
        step={0.5}
        description="Up to ten, in half steps."
      />
      <NumberField
        label="Adjustment"
        value={-1.5}
        onChange={() => {}}
        locale="de-DE"
        error="Review this adjustment."
      />
      <NumberField label="Locked quantity" value={3} onChange={() => {}} disabled />
    </div>
  );
}
