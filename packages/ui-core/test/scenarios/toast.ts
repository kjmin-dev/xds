import { builder, type Screen } from "../../src/preview/model.ts";

// Long enough that the test can rest the pointer on the toast before it is gone, short enough
// that waiting it out does not slow the suite down much.
export const TOAST = { message: "The draft was deleted.", duration: 1000 } as const;

export function toast(): Screen {
  const { ui, el, screen } = builder<{ open: boolean; deleted: boolean }>();
  return screen({ open: false, deleted: false }, [
    ui.Button({ onPress: () => ({ deleted: true, open: true }) }, "Delete a draft"),
    el("p", {}, (state) => (state.deleted ? "The draft is deleted." : "The draft is there.")),
    ui.Toast({
      open: (state) => state.open,
      onClose: () => ({ open: false }),
      message: TOAST.message,
      duration: TOAST.duration,
      action: { label: "Undo", onPress: () => ({ deleted: false }) },
    }),
  ]);
}
