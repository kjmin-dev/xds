import { Breadcrumb, Text } from "@acme/ui";
import { useState } from "react";

export function BreadcrumbDemo() {
  const [moved, setMoved] = useState("Nothing opened yet.");
  return (
    <div className="flex flex-col gap-3">
      <Breadcrumb
        items={[
          { label: "Home", href: "#top" },
          { label: "Projects", onPress: () => setMoved("Opened Projects.") },
          { label: "Website redesign" },
        ]}
      />
      <div className="max-w-56">
        <Breadcrumb
          items={[
            { label: "Home", href: "#top" },
            { label: "Settings", onPress: () => setMoved("Opened Settings.") },
            { label: "Notifications", onPress: () => setMoved("Opened Notifications.") },
            { label: "Email and messages" },
          ]}
        />
      </div>
      <Text variant="detail" tone="secondary">
        {moved}
      </Text>
    </div>
  );
}
