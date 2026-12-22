import { SortableList } from "@acme/ui";
import { useState } from "react";

const INITIAL = [
  { id: "tokens", label: "Design tokens", description: "Colors, typography, spacing" },
  { id: "components", label: "Core components", description: "Cross-platform primitives" },
  { id: "review", label: "Review", description: "Keeps its place", disabled: true },
  { id: "preview", label: "Design preview", description: "Visual regression suite" },
];

export function SortableListDemo() {
  const [items, setItems] = useState(INITIAL);

  return (
    <div style={{ maxWidth: 420 }}>
      <SortableList
        label="Build stages"
        items={items}
        onReorder={(ids) => {
          const byId = new Map(items.map((item) => [item.id, item]));
          setItems(
            ids.flatMap((id) => {
              const found = byId.get(id);
              return found ? [found] : [];
            }),
          );
        }}
      />
    </div>
  );
}
