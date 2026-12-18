import { SplitButton } from "@acme/ui";
import { useState } from "react";

export function SplitButtonDemo() {
  const [last, setLast] = useState("Ready");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start" }}>
      <SplitButton
        label="Publish"
        variant="primary"
        items={[
          { id: "draft", label: "Save as draft" },
          { id: "schedule", label: "Schedule publish" },
        ]}
        onPress={() => setLast("Published")}
        onSelect={(id) => setLast(`Selected: ${id}`)}
      />
      <span>{last}</span>
    </div>
  );
}
