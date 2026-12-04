import { RadioGroup } from "@acme/ui";
import { useState } from "react";

const DELIVERY = [
  { value: "standard", label: "Standard", description: "Three to five working days. Free." },
  { value: "express", label: "Express", description: "The next working day. 9 euros." },
  { value: "pickup", label: "Pick up in a store" },
] as const;

export function RadioGroupDemo() {
  const [delivery, setDelivery] = useState<(typeof DELIVERY)[number]["value"]>("standard");
  const [size, setSize] = useState<string>();
  return (
    <div className="grid gap-6 sm:grid-cols-3">
      <RadioGroup label="Delivery" options={DELIVERY} value={delivery} onChange={setDelivery} />
      <RadioGroup
        label="Size"
        options={[
          { value: "s", label: "Small" },
          { value: "m", label: "Medium" },
          { value: "l", label: "Large" },
        ]}
        value={size}
        onChange={setSize}
        {...(size === undefined ? { error: "Choose a size to continue." } : {})}
      />
      <RadioGroup label="Locked" options={DELIVERY} value="express" onChange={() => {}} disabled />
    </div>
  );
}
