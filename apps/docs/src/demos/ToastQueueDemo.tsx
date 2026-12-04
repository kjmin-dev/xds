import { Button, type QueuedToast, queueToast, Text, ToastQueue } from "@acme/ui";
import { useState } from "react";

const REPORTS = ["weekly", "monthly", "yearly"] as const;

export function ToastQueueDemo() {
  const [toasts, setToasts] = useState<QueuedToast[]>([]);
  const [archived, setArchived] = useState(0);
  return (
    // The toasts sit at the bottom of the frame, clear of the button above them.
    <div className="flex min-h-40 flex-col items-start gap-3">
      <Button
        onPress={() => {
          setToasts((current) =>
            REPORTS.reduce(
              (next, report, index) =>
                queueToast(next, {
                  id: archived + index,
                  message: `The ${report} report is archived.`,
                }),
              current,
            ),
          );
          setArchived((count) => count + REPORTS.length);
        }}
      >
        Archive three reports
      </Button>
      <Text variant="detail" tone="secondary">
        {toasts.length === 0 ? "Nothing to show." : `${toasts.length} to show, one at a time.`}
      </Text>
      <ToastQueue
        toasts={toasts}
        onClose={(id) => setToasts((current) => current.filter((toast) => toast.id !== id))}
      />
    </div>
  );
}
