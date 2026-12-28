import { builder, type Screen } from "../../src/preview/model.ts";

export const CONFIRM = {
  title: "Delete the weekly report?",
  description: "The report and its 12 comments are removed for everyone.",
} as const;

export const QUESTION = {
  title: "Keep the changes?",
  description: "You edited the report in another window.",
} as const;

export function dialog(): Screen {
  const { ui, screen } = builder<{ confirming: boolean; asking: boolean }>();
  return screen({ confirming: false, asking: false }, [
    ui.Button({ variant: "danger", onPress: () => ({ confirming: true }) }, "Delete the report"),
    ui.Button({ onPress: () => ({ asking: true }) }, "Ask"),
    ui.Dialog({
      open: (state) => state.confirming,
      onClose: () => ({ confirming: false }),
      ...CONFIRM,
      actions: [
        ui.Button({ onPress: () => ({ confirming: false }) }, "Cancel"),
        ui.Button({ variant: "danger", onPress: () => ({ confirming: false }) }, "Delete"),
      ],
    }),
    ui.Dialog({
      open: (state) => state.asking,
      onClose: () => ({ asking: false }),
      dismissible: false,
      ...QUESTION,
      actions: ui.Button({ variant: "primary", onPress: () => ({ asking: false }) }, "Keep"),
    }),
  ]);
}

type Focus = { naming: boolean; filtering: boolean; deleting: boolean; deleted: boolean };

/**
 * Overlays whose focus the app has a say in: a dialog and a drawer that start in a field and stay
 * at a press outside, and a question that takes away the button that asked it.
 */
export function dialogFocus(): Screen {
  const { ui, show, screen } = builder<Focus>();
  const next = () => document.getElementById("delete-second");
  return screen({ naming: false, filtering: false, deleting: false, deleted: false }, [
    ui.Button({ onPress: () => ({ naming: true }) }, "Rename"),
    ui.Dialog(
      {
        open: (state) => state.naming,
        onClose: () => ({ naming: false }),
        title: "Rename the report",
        dismissOnPressOutside: false,
      },
      ui.TextField({ label: "Name", autoFocus: true }),
    ),
    ui.Button({ onPress: () => ({ filtering: true }) }, "Filter"),
    ui.Drawer(
      {
        open: (state) => state.filtering,
        onClose: () => ({ filtering: false }),
        title: "Filters",
        dismissOnPressOutside: false,
        returnFocus: next,
      },
      ui.TextField({ label: "Owner", autoFocus: true }),
    ),
    show(
      (state) => !state.deleted,
      ui.Button({ onPress: () => ({ deleting: true }) }, "Delete the first"),
    ),
    ui.Button({ id: "delete-second" }, "Delete the second"),
    ui.AlertDialog({
      open: (state) => state.deleting,
      title: "Delete it?",
      confirmLabel: "Delete",
      onConfirm: () => ({ deleting: false, deleted: true }),
      onCancel: () => ({ deleting: false }),
      returnFocus: next,
    }),
  ]);
}
