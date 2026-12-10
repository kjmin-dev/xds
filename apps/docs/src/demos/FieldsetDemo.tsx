import { Checkbox, Fieldset } from "@acme/ui";
import { useState } from "react";

export function FieldsetDemo() {
  const [digest, setDigest] = useState(true);
  const [alerts, setAlerts] = useState(false);
  return (
    <Fieldset
      legend="Notification defaults"
      description="Choose how release updates reach your team."
    >
      <Checkbox label="Email digest" checked={digest} onChange={setDigest} />
      <Checkbox label="Security alerts" checked={alerts} onChange={setAlerts} />
    </Fieldset>
  );
}
