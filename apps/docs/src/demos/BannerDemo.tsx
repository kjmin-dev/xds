import { Banner, Button } from "@acme/ui";
import { useState } from "react";
import { Column } from "./layout.tsx";

export function BannerDemo() {
  const [dismissed, setDismissed] = useState(false);
  return (
    <Column>
      <Banner tone="info">A new version is available.</Banner>
      <Banner tone="success" title="Saved">
        Your changes are live.
      </Banner>
      {dismissed ? (
        <div>
          <Button size="sm" onPress={() => setDismissed(false)}>
            Show the banner again
          </Button>
        </div>
      ) : (
        <Banner
          tone="warning"
          title="Your trial ends in three days"
          action={{ label: "Choose a plan", onPress: () => {} }}
          onDismiss={() => setDismissed(true)}
        >
          After that the workspace becomes read-only.
        </Banner>
      )}
      <Banner tone="danger" title="Could not save">
        Check your connection and try again.
      </Banner>
    </Column>
  );
}
