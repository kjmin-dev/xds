import { Button, Dialog, Text } from "@acme/ui";
import { useState } from "react";

export function DialogDemo() {
  const [open, setOpen] = useState(false);
  const [deleted, setDeleted] = useState(false);
  return (
    // The dialog is centered in the frame, so the frame has to be tall enough to hold it.
    <div className="flex min-h-72 flex-col items-start gap-3">
      <Button variant="danger" onPress={() => setOpen(true)}>
        Delete the report
      </Button>
      <Text variant="detail" tone="secondary">
        {deleted ? "The report is deleted." : "The report is still there."}
      </Text>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Delete the weekly report?"
        description="The report and its 12 comments are removed for everyone. This cannot be undone."
        actions={
          <>
            <Button onPress={() => setOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              onPress={() => {
                setDeleted(true);
                setOpen(false);
              }}
            >
              Delete
            </Button>
          </>
        }
      />
    </div>
  );
}
