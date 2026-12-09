import { Button, CommandPalette, Text } from "@acme/ui";
import { useState } from "react";

export function CommandPaletteDemo() {
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState("None");
  return (
    <div className="flex min-h-64 flex-col items-start gap-3">
      <Button onPress={() => setOpen(true)}>Open command palette</Button>
      <Text variant="detail" tone="secondary">
        Last command: {last}
      </Text>
      <CommandPalette
        open={open}
        onOpenChange={setOpen}
        label="Command palette"
        commands={[
          { id: "doctor", label: "Run doctor", group: "CLI", shortcut: "⌘D" },
          { id: "theme", label: "Switch theme", group: "Appearance", shortcut: "⌘T" },
          { id: "docs", label: "Open docs", group: "Help" },
        ]}
        onSelect={(id) => setLast(id)}
      />
    </div>
  );
}
