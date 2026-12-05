import { PinInput } from "@acme/ui";
import { useState } from "react";
export function PinInputDemo() {
  const [value, setValue] = useState("");
  return (
    <div className="grid gap-6">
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
    </div>
  );
}
