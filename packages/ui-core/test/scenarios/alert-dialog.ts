import { builder } from "../../src/preview/model.ts";

type State = {
  open: boolean;
  result: string;
  draws: number;
  editing: boolean;
  discarding: boolean;
  saving: boolean;
  confirmed: number;
};
const { ui, el, screen } = builder<State>();

export function alertDialog() {
  return screen(
    {
      open: false,
      result: "Idle",
      draws: 0,
      editing: false,
      discarding: false,
      saving: false,
      confirmed: 0,
    },
    el(
      "div",
      {},
      ui.Button({ onPress: () => ({ open: true }) }, "Open alert"),
      ui.Button({ onPress: () => ({ editing: true }) }, "Edit project"),
      // What an app does while the dialog is open: a timer, or an answer of its server.
      ui.Button({ onPress: (s) => ({ draws: s.draws + 1 }) }, "Draw again"),
      ui.Button({ onPress: () => ({ saving: false }) }, "Fail to save"),
      ui.Text({}, (s) => s.result),
      ui.Text({}, (s) => `Drawn again: ${s.draws}`),
      ui.Text({}, (s) => `Confirmed: ${s.confirmed}`),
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
      ui.Dialog(
        {
          open: (s) => s.editing,
          title: "Project settings",
          onClose: () => ({ editing: false }),
        },
        ui.Button({ onPress: () => ({ discarding: true }) }, "Discard"),
      ),
      ui.AlertDialog({
        open: (s) => s.discarding,
        title: "Discard changes?",
        confirmLabel: "Discard all",
        cancelLabel: "Keep editing",
        loading: (s) => s.saving,
        onConfirm: (s) => ({ saving: true, confirmed: s.confirmed + 1 }),
        onOpenChange: (_, discarding) => ({ discarding }),
      }),
    ),
  );
}
