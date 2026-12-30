import { useEffect, useState } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { useTheme } from "./theme.ts";
import { type QueuedToast, type ToastQueueBaseProps, toastQueueStep } from "./toast-queue.ts";
import { Toast } from "./Toast.tsx";

export type ToastQueueProps = ToastQueueBaseProps & {
  /**
   * Called with a toast's id when its time is up or its action was taken. Take it out of
   * `toasts` in it.
   */
  onClose: (id: QueuedToast["id"]) => void;
  /** Put on the surface of the toast shown, as Toast takes it. */
  style?: StyleProp<ViewStyle>;
};

/**
 * Shows the app's toasts one at a time, in their order: the first of `toasts`, which stays for
 * its own `duration` or until its action is taken, and then the next, `motion.duration.normal`
 * after the one before has gone, so that each is read and announced as a message of its own.
 * Add a toast with `queueToast`, which keeps at most three waiting, and take one out in
 * `onClose`. Put it where a single Toast would go: last in the view that fills the screen.
 */
export function ToastQueue({ toasts, onClose, style }: ToastQueueProps) {
  const { motion } = useTheme();
  const [visible, setVisible] = useState<QueuedToast["id"] | undefined>(undefined);
  // The toast drawn, kept while it slides away after it has left the queue, so that it does not
  // go blank on its way out.
  const [drawn, setDrawn] = useState<QueuedToast | undefined>(undefined);
  const step = toastQueueStep(toasts, visible);
  const first = toasts[0];

  useEffect(() => {
    if (step === "close") {
      setVisible(undefined);
      return undefined;
    }
    if (step !== "wait" || first === undefined) return undefined;
    const timer = setTimeout(() => {
      setDrawn(first);
      setVisible(first.id);
    }, motion.duration.normal);
    return () => clearTimeout(timer);
  }, [step, first, motion.duration.normal]);

  const open = step === "keep";
  // While it is shown, the app's latest copy of it, should the app change its message.
  const toast = open ? first : drawn;
  return (
    <Toast
      open={open}
      message={toast?.message ?? ""}
      tone={toast?.tone ?? "neutral"}
      action={toast?.action}
      duration={toast?.duration}
      style={style}
      onClose={() => {
        if (open && first !== undefined) onClose(first.id);
      }}
    />
  );
}
