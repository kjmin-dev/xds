import { PinInput } from "@acme/ui-native";
import { useState } from "react";
import { Section } from "./Section.tsx";
export function PinInputSection() {
  const [value, setValue] = useState("");
  return (
    <Section title="PinInput">
      <PinInput
        label="Verification code"
        value={value}
        onChange={setValue}
        description="Enter the six-digit code."
      />
      <PinInput label="Private code" value="0123" onChange={() => {}} length={4} mask otp={false} />
      <PinInput
        label="Recovery code"
        value="A0B1"
        onChange={() => {}}
        length={4}
        type="alphanumeric"
        error="This code has expired."
      />
      <PinInput label="Locked code" value="123456" onChange={() => {}} disabled />
    </Section>
  );
}
