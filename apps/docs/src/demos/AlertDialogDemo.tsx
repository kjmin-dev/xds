import { AlertDialog, Button } from "@acme/ui";
import { useState } from "react";

export function AlertDialogDemo() {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-48 items-start gap-4">
      <Button variant="danger" onPress={() => setOpen(true)}>
        Delete workspace
      </Button>
      <AlertDialog
        open={open}
        title="Delete workspace?"
        description="This removes all projects and cannot be undone."
        tone="danger"
        confirmLabel="Delete"
        onConfirm={() => setOpen(false)}
        onCancel={() => setOpen(false)}
        onOpenChange={setOpen}
      />
    </div>
  );
}
