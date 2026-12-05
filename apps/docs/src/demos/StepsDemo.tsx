import { Steps } from "@acme/ui";
import { useState } from "react";
export function StepsDemo() {
  const [value, setValue] = useState<string | null>("delivery");
  const items = [
    { value: "account", label: "Account", completed: true },
    { value: "delivery", label: "Delivery", description: "Choose an address" },
    { value: "payment", label: "Payment", error: "Payment required" },
    { value: "review", label: "Review", disabled: true },
  ];
  return (
    <div className="grid gap-6">
      <Steps label="Checkout" steps={items} value={value} onChange={setValue} layout="horizontal" />
      <Steps
        label="Vertical checkout"
        steps={items}
        value={value}
        onChange={setValue}
        layout="vertical"
      />
      <Steps
        label="Completed flow"
        steps={[{ value: "done", label: "Finished", completed: true }]}
        value={null}
      />
    </div>
  );
}
