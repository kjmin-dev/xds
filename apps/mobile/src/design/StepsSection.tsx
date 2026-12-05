import { Steps } from "@acme/ui-native";
import { useState } from "react";
import { Section } from "./Section.tsx";
export function StepsSection() {
  const [value, setValue] = useState<string | null>("delivery");
  const items = [
    { value: "account", label: "Account", completed: true },
    { value: "delivery", label: "Delivery", description: "Choose an address" },
    { value: "payment", label: "Payment", error: "Payment required" },
    { value: "review", label: "Review", disabled: true },
  ];
  return (
    <Section title="Steps">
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
    </Section>
  );
}
