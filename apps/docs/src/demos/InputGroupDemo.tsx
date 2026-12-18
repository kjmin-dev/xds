import { InputGroup, TextField } from "@acme/ui";
import { useState } from "react";

export function InputGroupDemo() {
  const [host, setHost] = useState("design");
  return (
    <InputGroup startAddon="https://" endAddon=".acme.dev">
      <TextField label="Subdomain" value={host} onChange={setHost} />
    </InputGroup>
  );
}
