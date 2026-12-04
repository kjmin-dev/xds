import { Button, Text, Toast } from "@acme/ui";
import { useState } from "react";

export function ToastDemo() {
  const [open, setOpen] = useState(false);
  const [deleted, setDeleted] = useState(false);
  return (
    // The toast sits at the bottom of the frame, clear of the button above it.
    <div className="flex min-h-40 flex-col items-start gap-3">
      <Button
        onPress={() => {
          setDeleted(true);
          setOpen(true);
        }}
      >
        Delete a draft
      </Button>
      <Text variant="detail" tone="secondary">
        {deleted ? "The draft is deleted." : "The draft is there."}
      </Text>
      <Toast
        open={open}
        onClose={() => setOpen(false)}
        message="The draft was deleted."
        action={{ label: "Undo", onPress: () => setDeleted(false) }}
      />
    </div>
  );
}
