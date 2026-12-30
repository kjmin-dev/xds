import { builder, type Screen } from "../../src/preview/model.ts";
import type { ToastTone } from "../../src/toast.ts";

// Long enough that the test can rest the pointer on the toast before it is gone, short enough
// that waiting it out does not slow the suite down much.
export const TOAST = { message: "The draft was deleted.", duration: 1000 } as const;

export const TONES = ["info", "success", "warning", "danger"] as const;

export function toast(): Screen {
  const { ui, el, screen } = builder<{ open: boolean; deleted: boolean; tone: ToastTone }>();
  return screen({ open: false, deleted: false, tone: "neutral" }, [
    ui.Button({ onPress: () => ({ deleted: true, open: true }) }, "Delete a draft"),
    ...TONES.map((tone) => ui.Button({ onPress: () => ({ open: true, tone }) }, `Show ${tone}`)),
    el("p", {}, (state) => (state.deleted ? "The draft is deleted." : "The draft is there.")),
    ui.Toast({
      open: (state) => state.open,
      onClose: () => ({ open: false }),
      message: TOAST.message,
      tone: (state) => state.tone,
      duration: TOAST.duration,
      action: { label: "Undo", onPress: () => ({ deleted: false }) },
    }),
  ]);
}
