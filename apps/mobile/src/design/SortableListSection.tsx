import { SortableList, type SortableListItem, Text } from "@acme/ui-native";
import { useState } from "react";
import { Section } from "./Section.tsx";

const ITEMS: SortableListItem[] = [
  { id: "tokens", label: "Design tokens", description: "Single source of truth" },
  { id: "components", label: "Component contract", description: "Cross-platform APIs" },
  { id: "preview", label: "Design preview" },
  { id: "goldens", label: "Goldens", description: "Disabled: always the fourth", disabled: true },
  { id: "release", label: "Release", description: "Packages for every client" },
];

export function SortableListSection() {
  const [items, setItems] = useState(ITEMS);
  const [times, setTimes] = useState(0);
  return (
    <Section title="SortableList">
      <SortableList
        label="Build pipeline"
        items={items}
        onReorder={(ids) => {
          setTimes((n) => n + 1);
          setItems((current) => ids.flatMap((id) => current.filter((item) => item.id === id)));
        }}
      />
      <Text variant="footnote" tone="secondary">
        {`Reordered ${times} times`}
      </Text>
    </Section>
  );
}
