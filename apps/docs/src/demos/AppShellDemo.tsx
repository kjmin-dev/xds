import { bell, house, messageSquare, settings } from "@acme/tokens/icons";
import { AppShell, type AppShellSizeClass, SegmentedControl, Sidebar, Text } from "@acme/ui";
import { useState } from "react";

const PLACES = [
  {
    items: [
      { value: "home", label: "Home", icon: house },
      { value: "messages", label: "Messages", icon: messageSquare },
      { value: "activity", label: "Activity", icon: bell },
      { value: "settings", label: "Settings", icon: settings },
    ],
  },
];
const TABS = [
  { value: "home", label: "Home" },
  { value: "messages", label: "Messages" },
  { value: "activity", label: "Activity" },
];

export function AppShellDemo() {
  const [place, setPlace] = useState("home");
  const [size, setSize] = useState<AppShellSizeClass>();
  return (
    <div className="flex h-80 w-full flex-col gap-3">
      <Text variant="detail" tone="secondary">
        {size ? `The shell is ${size} at this width.` : "The shell goes by its own width."}
      </Text>
      <div className="min-h-0 flex-1">
        <AppShell
          title="Workspace"
          sidebar={<Sidebar label="Places" sections={PLACES} value={place} onChange={setPlace} />}
          navigationRail={
            <Sidebar label="Places" collapsed sections={PLACES} value={place} onChange={setPlace} />
          }
          tabBar={
            <SegmentedControl
              aria-label="Places"
              options={TABS}
              value={place}
              onChange={setPlace}
            />
          }
          onSizeClassChange={setSize}
        >
          <Text tone="secondary">The content keeps its state at every width.</Text>
        </AppShell>
      </div>
    </div>
  );
}
