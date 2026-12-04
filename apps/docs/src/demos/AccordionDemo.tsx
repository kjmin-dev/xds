import { Accordion } from "@acme/ui";
import { useState } from "react";
import { Column } from "./layout.tsx";

export function AccordionDemo() {
  const [open, setOpen] = useState<string[]>(["seats"]);
  return (
    <Column>
      <Accordion
        items={[
          {
            value: "cancel",
            title: "Can I cancel at any time?",
            content: "Yes. The plan stays active until the end of the period you paid for.",
          },
          {
            value: "seats",
            title: "How are seats counted?",
            description: "Guests are free",
            content: "Each person with an account in the workspace takes a seat. Guests do not.",
          },
          {
            value: "invoice",
            title: "Where do I find my invoices?",
            content: "Under Settings, then Billing.",
          },
        ]}
        expanded={open}
        onChange={setOpen}
      />
    </Column>
  );
}
