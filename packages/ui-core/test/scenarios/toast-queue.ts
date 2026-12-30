import { builder, type Screen } from "../../src/preview/model.ts";
import { type QueuedToast, queueToast } from "../../src/toast-queue.ts";
import { TOAST } from "./toast.ts";

/** The messages the toast queue's screen raises at once, in order, and one raised again. */
export const QUEUED = [
  "The weekly report is archived.",
  "The monthly report is archived.",
] as const;

/**
 * A button that raises two toasts at once and one that raises the first again, through the
 * queue's own rule, `queueToast`; and how many are left to show.
 */
export function toastQueue(): Screen {
  type Queued = QueuedToast & { id: number };
  const { ui, el, screen } = builder<{ queued: readonly Queued[]; raised: number }>();
  const raise = (state: { queued: readonly Queued[]; raised: number }, messages: string[]) => ({
    queued: messages.reduce(
      (queued, message, index) =>
        queueToast(queued, {
          id: state.raised + index,
          message,
          duration: TOAST.duration,
          tone: index === 0 ? "success" : "danger",
        }),
      state.queued,
    ),
    raised: state.raised + messages.length,
  });
  return screen({ queued: [], raised: 0 }, [
    ui.Button({ onPress: (state) => raise(state, [...QUEUED]) }, "Archive two"),
    ui.Button({ onPress: (state) => raise(state, [QUEUED[1]]) }, "Archive the monthly again"),
    el("p", {}, "Left: ", (state) => String(state.queued.length)),
    ui.ToastQueue({
      toasts: (state) => state.queued,
      onClose: (state, id) => ({ queued: state.queued.filter((toast) => toast.id !== id) }),
    }),
  ]);
}
