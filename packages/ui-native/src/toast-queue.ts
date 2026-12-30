// The same rules as the web's (`queueToast` and `toastQueueStep` in `@acme/ui-core`), which this
// library does not depend on.

import type { BannerTone } from "./button-variants.ts";

/** What a toast reports: something that went well, that went wrong, or neither. */
export type ToastTone = "neutral" | BannerTone;

/** One thing the person can do about a toast's message, such as undoing it. */
type ToastAction = { label: string; onPress: () => void };

/** A toast in a ToastQueue: what Toast shows, with the id the queue reports it by. */
export type QueuedToast = {
  /** Names the toast to the app, in `onClose`. */
  id: string | number;
  message: string;
  /** What it reports, as Toast's `tone`. */
  tone?: ToastTone;
  /** One thing the person can do about the message, such as undoing it. */
  action?: ToastAction;
  /** How long it stays once it shows, in milliseconds. 0 keeps it until the app removes it. */
  duration?: number;
};

/** The toasts a ToastQueue shows. */
export type ToastQueueBaseProps = {
  /**
   * The toasts to show, oldest first. The queue shows the first, and the rest wait their turn.
   * Add one with `queueToast`, and take one out when the queue closes it.
   */
  toasts: readonly QueuedToast[];
};

/**
 * How many toasts wait behind the one shown. A toast says what just happened, and one that has
 * waited behind three others, for several seconds each, no longer does: `queueToast` lets the
 * oldest that waits make way for a new one.
 */
export const TOAST_QUEUE_WAITING = 3;

/**
 * `toasts` with `toast` added at the end. The one shown, the first, stays; one that says what
 * the last to wait says takes that one's place, so a save repeated five times leaves one
 * "Saved" waiting, not five; and no more than `TOAST_QUEUE_WAITING` wait, the oldest making way.
 */
export function queueToast<T extends QueuedToast>(toasts: readonly T[], toast: T): T[] {
  const [shown, ...waiting] = toasts;
  if (shown === undefined) return [toast];
  const last = waiting.at(-1);
  const next =
    last !== undefined && last.message === toast.message
      ? [...waiting.slice(0, -1), toast]
      : [...waiting, toast];
  return [shown, ...next.slice(-TOAST_QUEUE_WAITING)];
}

/**
 * What a queue shows: the toast it shows, if any. A queue shows the first toast; when the app
 * takes that one out it closes, and the next comes `motion.duration.normal` later, not at once:
 * the time a toast takes to leave where it slides away, so the two are never on screen together
 * or read as one, a screen reader announces the next as a message of its own, and the next
 * one's time starts afresh. `visible` is the id of the toast on screen, which the
 * queue keeps, and the result is what it does next.
 */
export function toastQueueStep(
  toasts: readonly QueuedToast[],
  visible: QueuedToast["id"] | undefined,
): "keep" | "close" | "wait" | "idle" {
  const first = toasts[0];
  if (visible !== undefined) return first?.id === visible ? "keep" : "close";
  return first === undefined ? "idle" : "wait";
}
