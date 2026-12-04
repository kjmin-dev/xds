import assert from "node:assert/strict";
import { test } from "node:test";
import {
  type QueuedToast,
  queueToast,
  TOAST_QUEUE_WAITING,
  toastQueueStep,
} from "./toast-queue.ts";

const add = (toasts: QueuedToast[], ...messages: string[]) =>
  messages.reduce(
    (queue, message) => queueToast(queue, { id: queue.length + message, message }),
    toasts,
  );

test("a toast joins the end, behind the one shown", () => {
  const toasts = add([], "Archived", "Moved");
  assert.deepEqual(
    toasts.map((toast) => toast.message),
    ["Archived", "Moved"],
  );
});

test("the same message as the last to wait takes its place, but not the one shown", () => {
  const toasts = add([], "Saved", "Saved", "Saved", "Saved");
  assert.deepEqual(
    toasts.map((toast) => toast.message),
    ["Saved", "Saved"],
  );
  assert.equal(toasts[1]?.id, "2Saved");
});

test("no more than a few wait, and the oldest makes way", () => {
  const toasts = add([], "One", "Two", "Three", "Four", "Five");
  assert.equal(toasts.length, 1 + TOAST_QUEUE_WAITING);
  assert.deepEqual(
    toasts.map((toast) => toast.message),
    ["One", "Three", "Four", "Five"],
  );
});

test("a queue closes the toast the app took out, then waits before the next", () => {
  const toasts = add([], "Archived", "Moved");
  assert.equal(toastQueueStep([], undefined), "idle");
  assert.equal(toastQueueStep(toasts, undefined), "wait");
  assert.equal(toastQueueStep(toasts, toasts[0]?.id), "keep");
  assert.equal(toastQueueStep(toasts.slice(1), toasts[0]?.id), "close");
  assert.equal(toastQueueStep([], toasts[0]?.id), "close");
});
