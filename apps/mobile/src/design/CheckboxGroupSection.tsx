import { CheckboxGroup } from "@acme/ui-native";
import { useState } from "react";
import { Section } from "./Section.tsx";
export function CheckboxGroupSection() {
  const [values, setValues] = useState<string[]>(["email"]);
  return (
    <Section title="CheckboxGroup">
      <CheckboxGroup
        label="Updates"
        options={[
          { value: "email", label: "Email", description: "Weekly summary" },
          { value: "sms", label: "SMS" },
          { value: "push", label: "Push", disabled: true },
        ]}
        values={values}
        onValuesChange={setValues}
        description="Choose your channels."
      />
      <CheckboxGroup
        label="Required choices"
        options={[{ value: "email", label: "Email" }]}
        values={[]}
        onValuesChange={() => {}}
        error="Choose at least one channel."
      />
      <CheckboxGroup
        label="Managed choices"
        options={[{ value: "email", label: "Email" }]}
        values={["email"]}
        onValuesChange={() => {}}
        disabled
      />
    </Section>
  );
}
