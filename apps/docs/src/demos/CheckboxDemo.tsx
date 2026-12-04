import { Checkbox } from "@acme/ui";
import { useState } from "react";
import { Row } from "./layout.tsx";

// A checkbox over a group: mixed while some of the group are checked, and a press sets all.
function CheckboxGroupDemo() {
  const [email, setEmail] = useState(true);
  const [texts, setTexts] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <Checkbox
        label="All notifications"
        checked={email && texts}
        indeterminate={email !== texts}
        onChange={(all) => {
          setEmail(all);
          setTexts(all);
        }}
      />
      <div className="flex flex-col gap-2 ps-6">
        <Checkbox label="Email" checked={email} onChange={setEmail} />
        <Checkbox label="Text messages" checked={texts} onChange={setTexts} />
      </div>
    </div>
  );
}

export function CheckboxDemo() {
  const [on, setOn] = useState(true);
  const [off, setOff] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <Row>
        <Checkbox label="Remember me" checked={on} onChange={setOn} />
        <Checkbox label="Send me updates" checked={off} onChange={setOff} />
        <Checkbox label="Locked" checked disabled onChange={() => {}} />
      </Row>
      <CheckboxGroupDemo />
    </div>
  );
}
