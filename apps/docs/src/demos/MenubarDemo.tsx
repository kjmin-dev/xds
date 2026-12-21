import { Menubar, Text } from "@acme/ui";
import { useState } from "react";

const MENUS = [
  {
    id: "file",
    label: "File",
    items: [
      { id: "new", label: "New File", shortcut: "⌘N" },
      { id: "save", label: "Save", shortcut: "⌘S" },
    ],
  },
  {
    id: "view",
    label: "View",
    items: [
      { id: "zoom-in", label: "Zoom In", shortcut: "⌘+" },
      { id: "zoom-out", label: "Zoom Out", shortcut: "⌘-" },
    ],
  },
];

export function MenubarDemo() {
  const [last, setLast] = useState<string | null>(null);

  return (
    <div style={{ display: "grid", gap: 12, maxWidth: 420 }}>
      <Menubar label="Application menu" menus={MENUS} onSelect={setLast} />
      {last && (
        <Text variant="detail" tone="secondary">
          Selected: {last}
        </Text>
      )}
    </div>
  );
}
