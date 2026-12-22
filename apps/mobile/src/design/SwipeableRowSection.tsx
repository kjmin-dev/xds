import { pin, trash } from "@acme/tokens/icons";
import { SwipeableRow, Text } from "@acme/ui-native";
import { useState } from "react";
import { Section } from "./Section.tsx";

export function SwipeableRowSection() {
  const [last, setLast] = useState("Swipe it to either side.");
  return (
    <Section title="SwipeableRow">
      <SwipeableRow
        label="Release 2.4 notification"
        leadingActions={[{ id: "pin", label: "Pin", icon: pin }]}
        trailingActions={[
          { id: "later", label: "Later" },
          { id: "delete", label: "Delete", icon: trash, tone: "danger" },
        ]}
        onAction={(id) => setLast(`Chosen: ${id}`)}
      >
        <Text variant="label">Release 2.4 is out</Text>
        <Text variant="detail" tone="secondary">
          {last}
        </Text>
      </SwipeableRow>
    </Section>
  );
}
