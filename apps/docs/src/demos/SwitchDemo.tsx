import { Switch } from "@acme/ui";
import { useState } from "react";
import { Row } from "./layout.tsx";

export function SwitchDemo() {
  const [on, setOn] = useState(true);
  const [off, setOff] = useState(false);
  return (
    <Row>
      <Switch label="Notifications" checked={on} onChange={setOn} />
      <Switch label="Weekly digest" checked={off} onChange={setOff} />
      <Switch label="Locked" checked={false} disabled onChange={() => {}} />
    </Row>
  );
}
