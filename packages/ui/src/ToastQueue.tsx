import { motion } from "@acme/tokens";
import {
  type QueuedToast,
  readCssMs,
  type ToastQueueBaseProps,
  toastQueueStep,
} from "@acme/ui-core";
import { useEffect, useState } from "react";
import type { RootProps } from "./root.ts";
import { Toast } from "./Toast.tsx";

export { type QueuedToast, queueToast } from "@acme/ui-core";

/** `className`, `style`, `id` and `data-*` go on the toast shown, as Toast takes them. */
export type ToastQueueProps = ToastQueueBaseProps &
  RootProps & {
    /**
     * Called with a toast's id when its time is up or its action was taken. Take it out of
     * `toasts` in it.
     */
    onClose: (id: QueuedToast["id"]) => void;
  };

/**
 * Shows the app's toasts one at a time, in their order: the first of `toasts`, which stays for
 * its own `duration` or until its action is taken, and then the next, `motion.duration.normal`
 * after the one before has gone, so that each is read and announced as a message of its own.
 * Add a toast with `queueToast`, which keeps at most three waiting, and take one out in
 * `onClose`. Put one where a single Toast would go.
 */
export function ToastQueue(props: ToastQueueProps) {
  const { toasts, onClose, ...root } = props;
  const [visible, setVisible] = useState<QueuedToast["id"] | undefined>(undefined);
  const step = toastQueueStep(toasts, visible);
  const first = toasts[0];

  useEffect(() => {
    if (step === "close") {
      setVisible(undefined);
      return undefined;
    }
    if (step !== "wait" || first === undefined) return undefined;
    const gap = readCssMs(null, "--acme-motion-duration-normal", motion.duration.normal);
    const timer = setTimeout(() => setVisible(first.id), gap);
    return () => clearTimeout(timer);
  }, [step, first]);

  const shown = step === "keep" ? first : undefined;
  return (
    <Toast
      {...root}
      open={shown !== undefined}
      message={shown?.message ?? ""}
      tone={shown?.tone ?? "neutral"}
      action={shown?.action}
      duration={shown?.duration}
      onClose={() => {
        if (shown !== undefined) onClose(shown.id);
      }}
    />
  );
}
