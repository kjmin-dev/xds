import { info, share2 } from "@acme/tokens/icons";
import { Button, IconButton, Popover, Text } from "@acme/ui";
import { useState } from "react";
import { Row } from "./layout.tsx";

export function PopoverDemo() {
  const [sharing, setSharing] = useState(false);
  const [copied, setCopied] = useState("Nothing copied yet.");
  return (
    // Tall enough for the open popover, which would otherwise be cut off by the frame.
    <div className="flex min-h-64 flex-col gap-3">
      <Row>
        <Popover
          title="Share the report"
          trigger={<Button iconStart={share2}>Share</Button>}
          open={sharing}
          onOpenChange={setSharing}
        >
          <Text variant="detail" tone="secondary">
            Everyone with the link can read the report. No one can change it.
          </Text>
          <Button
            variant="primary"
            onPress={() => {
              setSharing(false);
              setCopied("The link is copied.");
            }}
          >
            Copy the link
          </Button>
        </Popover>
        <Popover
          title="Due dates"
          trigger={<IconButton icon={info} label="About due dates" variant="secondary" />}
        >
          <Text variant="detail" tone="secondary">
            A report is due at the end of the Friday it is for.
          </Text>
        </Popover>
      </Row>
      <Text variant="detail" tone="secondary">
        {copied}
      </Text>
    </div>
  );
}
