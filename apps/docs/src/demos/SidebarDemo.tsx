import { bell, bookmark, house, messageSquare, star } from "@acme/tokens/icons";
import { Avatar, Sidebar, type SidebarSection, Text } from "@acme/ui";
import { useState } from "react";
import { PORTRAIT } from "./pictures.ts";

// Icons made of closed shapes, since the current place's icon is filled.
const PLACES: SidebarSection[] = [
  {
    items: [
      { value: "home", label: "Home", icon: house },
      { value: "messages", label: "Messages", icon: messageSquare, count: 12 },
      { value: "activity", label: "Activity", icon: bell, count: 3 },
    ],
  },
  {
    title: "Library",
    items: [
      { value: "saved", label: "Saved", icon: bookmark, count: 128 },
      { value: "starred", label: "Starred", icon: star },
    ],
  },
];

export function SidebarDemo() {
  const [place, setPlace] = useState("messages");
  return (
    <div className="flex flex-wrap gap-4">
      {[false, true].map((collapsed) => (
        // A fixed height, as a window would give it, so the footer sits at the bottom.
        <div
          key={String(collapsed)}
          className="flex h-80 overflow-hidden rounded-acme-md border border-acme-border-default"
        >
          <Sidebar
            label={collapsed ? "Main, collapsed" : "Main"}
            sections={PLACES}
            value={place}
            onChange={setPlace}
            collapsed={collapsed}
            footer={
              <div
                className={`flex items-center gap-2 py-1 ${collapsed ? "justify-center" : "px-2"}`}
              >
                <Avatar name="Ada Lovelace" src={PORTRAIT} size="sm" />
                {!collapsed && (
                  <Text variant="detail" as="span">
                    Ada Lovelace
                  </Text>
                )}
              </div>
            }
          />
          <div className="w-32 p-4">
            <Text variant="detail" tone="secondary" as="span">
              {place}
            </Text>
          </div>
        </div>
      ))}
    </div>
  );
}
