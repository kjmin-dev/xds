import { NativeSelect } from "@acme/ui";
import { useState } from "react";

export function NativeSelectDemo() {
  const [region, setRegion] = useState("kr");

  return (
    <div style={{ maxWidth: 320 }}>
      <NativeSelect
        label="Region"
        value={region}
        options={[
          { value: "kr", label: "Seoul (ap-northeast-2)" },
          { value: "jp", label: "Tokyo (ap-northeast-1)" },
          { value: "us", label: "Oregon (us-west-2)" },
        ]}
        onChange={setRegion}
      />
    </div>
  );
}
