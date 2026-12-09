import { builder } from "../../src/preview/model.ts";

type State = { open: boolean; result: string };
const { ui, el, screen } = builder<State>();

export function alertDialog() {
  return screen(
    { open: false, result: "Idle" },
    el(
      "div",
      {},
      ui.Button({ onPress: () => ({ open: true }) }, "Open alert"),
      ui.Text({}, (s) => s.result),
      ui.AlertDialog({
        open: (s) => s.open,
        title: "Delete project?",
        description: "This cannot be undone.",
        tone: "danger",
        confirmLabel: "Delete",
        onCancel: () => ({ open: false, result: "Cancelled" }),
        onConfirm: () => ({ open: false, result: "Confirmed" }),
        onOpenChange: (_, open) => ({ open }),
      }),
    ),
  );
}
