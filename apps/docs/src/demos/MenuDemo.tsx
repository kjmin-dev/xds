import {
  chevronDown,
  copy,
  ellipsis,
  folder,
  layoutGrid,
  list,
  pencil,
  share2,
  trash,
} from "@acme/tokens/icons";
import { Button, Card, IconButton, Menu, Text } from "@acme/ui";
import { useState } from "react";
import { Row } from "./layout.tsx";

export function MenuDemo() {
  const [chosen, setChosen] = useState("Nothing chosen yet.");
  const [density, setDensity] = useState<"comfortable" | "compact">("comfortable");
  return (
    // Tall enough for the open menu, which would otherwise be cut off by the frame.
    <div className="flex min-h-96 flex-col gap-3">
      <Row>
        <Menu
          label="Report actions"
          trigger={<Button iconEnd={chevronDown}>Actions</Button>}
          items={[
            { label: "Rename", icon: pencil, onSelect: () => setChosen("Rename.") },
            { label: "Duplicate", icon: copy, onSelect: () => setChosen("Duplicate.") },
            { label: "Archive", icon: folder, onSelect: () => {}, disabled: true },
            {
              label: "Share",
              icon: share2,
              items: [
                { label: "Copy the link", onSelect: () => setChosen("Copy the link.") },
                { label: "Send to the team", onSelect: () => setChosen("Send to the team.") },
              ],
            },
            "separator",
            {
              label: "Comfortable",
              icon: list,
              selected: density === "comfortable",
              onSelect: () => setDensity("comfortable"),
            },
            {
              label: "Compact",
              icon: layoutGrid,
              selected: density === "compact",
              onSelect: () => setDensity("compact"),
            },
            "separator",
            { label: "Delete", icon: trash, danger: true, onSelect: () => setChosen("Delete.") },
          ]}
        />
        <Menu
          label="File actions"
          triggerMode="context"
          trigger={<Card>Weekly report</Card>}
          items={[{ label: "Rename", shortcut: "F2", onSelect: () => setChosen("Rename.") }]}
        />
        <Menu
          label="More actions"
          align="end"
          trigger={<IconButton icon={ellipsis} label="More actions" variant="secondary" />}
          items={[
            { label: "Copy the link", onSelect: () => setChosen("Copy the link.") },
            { label: "Open in a new window", onSelect: () => setChosen("Open in a new window.") },
          ]}
        />
      </Row>
      <Text variant="detail" tone="secondary">
        {chosen} Density: {density}.
      </Text>
    </div>
  );
}
