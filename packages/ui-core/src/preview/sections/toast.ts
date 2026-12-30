import { queueToast } from "../../toast-queue.ts";
import { row, ui } from "../kit.ts";
import type { Overlay } from "../page.ts";

const TONES = ["info", "success", "warning", "danger"] as const;
const REPORTS = ["weekly", "monthly", "yearly"] as const;

export const toast = (open: Overlay | undefined) => [
  row(
    "toast",
    ui.Button(
      { onPress: () => ({ deleted: true, toast: true, toastTone: "neutral" }) },
      "Delete a draft",
    ),
    ...TONES.map((toastTone) =>
      ui.Button({ size: "sm", onPress: () => ({ toast: true, toastTone }) }, toastTone),
    ),
    ui.Text({ variant: "detail", tone: "secondary", as: "span" }, (state) =>
      state.deleted ? "The draft is deleted." : "The draft is there.",
    ),
  ),
  ui.Toast({
    open: (state) => state.toast,
    onClose: () => ({ toast: false }),
    message: "The draft was deleted.",
    tone: (state) => state.toastTone,
    action: { label: "Undo", onPress: () => ({ deleted: false }) },
    // The scripted mode keeps it, so a capture does not race the timer.
    ...(open === "toast" ? { duration: 0 } : {}),
  }),
  row(
    "queue",
    ui.Button(
      {
        onPress: (state) => ({
          queued: REPORTS.reduce(
            (queued, report, index) =>
              queueToast(queued, {
                id: state.archived + index,
                message: `The ${report} report is archived.`,
                tone: "success",
              }),
            state.queued,
          ),
          archived: state.archived + REPORTS.length,
        }),
      },
      "Archive three reports",
    ),
    ui.Text({ variant: "detail", tone: "secondary", as: "span" }, (state) =>
      state.queued.length === 0
        ? "Nothing to show."
        : `${state.queued.length} to show, one at a time.`,
    ),
  ),
  ui.ToastQueue({
    toasts: (state) => state.queued,
    onClose: (state, id) => ({ queued: state.queued.filter((toast) => toast.id !== id) }),
  }),
];
