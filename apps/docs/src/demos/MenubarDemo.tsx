import { Menubar, Text } from "@acme/ui";
import { useState } from "react";

const MENUS = [
  {
    id: "file",
    label: "File",
    items: [
      { id: "new", label: "New File", shortcut: "⌘N" },
      {
        id: "recent",
        label: "Open Recent",
        items: [
          { id: "report", label: "Weekly report" },
          { id: "roadmap", label: "Roadmap" },
        ],
      },
      { id: "save", label: "Save", shortcut: "⌘S" },
      { id: "export", label: "Export", disabled: true },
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
    // A menu opens inside the frame, which has to be tall enough for it.
    <div className="flex min-h-48 flex-col items-start gap-3">
      <Menubar label="Application menu" menus={MENUS} onSelect={setLast} />
      {last && (
        <Text variant="detail" tone="secondary">
          Selected: {last}
        </Text>
      )}
    </div>
  );
}
